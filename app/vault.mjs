import { db } from "./accounts.mjs";
import { cloud } from "./storage.mjs";
import { createHash, randomUUID } from "node:crypto";

// Dedicated private object store. Browser clients never receive storage credentials.
const bucket = "dearher-private-v1";
let opening;
function database() {
  const d=db();
  d.exec("CREATE TABLE IF NOT EXISTS dh_files(path TEXT PRIMARY KEY, payload TEXT NOT NULL)");
  return d;
}
async function raw(path, method="GET", body) {
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  const url=process.env.SUPABASE_URL?.replace(/\/$/,"");
  if(!key || !url?.startsWith("https://")) throw Error("Missing storage configuration");
  const r=await fetch(url+"/storage/v1/"+path,{
    method, cache:"no-store", redirect:"error", signal:AbortSignal.timeout(15000),
    headers:{apikey:key,...(key.startsWith("sb_secret_")?{}:{Authorization:"Bearer "+key}),
      "Content-Type":"application/json","Cache-Control":"no-cache"},
    body:body===undefined?undefined:JSON.stringify(body)
  });
  const rawText=await r.text();
  let data=null;
  if(rawText){try{data=JSON.parse(rawText);}catch{data={message:rawText};}}
  if(!r.ok) {
    const e=new Error("Storage unavailable");
    e.code=data?.errorCode || data?.error;
    if(data?.message==="Bucket not found")e.code="NoSuchBucket";
    e.status=Number(data?.statusCode||r.status);
    throw e;
  }
  return data;
}
async function ensure() {
  let b;
  try { b=await raw("bucket/"+bucket); }
  catch(e){
    if(e.status!==404 && e.code!=="NoSuchBucket") throw e;
    try { await raw("bucket","POST",{id:bucket,name:bucket,public:false}); }
    catch(err){if(err.status!==409)throw err;}
    b=await raw("bucket/"+bucket);
  }
  if(b.public!==false) throw Error("Private storage required");
}
async function store(...args) {
  opening??=ensure().catch(e=>{opening=null;throw e});
  await opening;
  return raw(...args);
}
async function write(path,payload){
  if(!cloud()) return !!database().prepare("INSERT OR IGNORE INTO dh_files VALUES(?,?)").run(path,JSON.stringify(payload)).changes;
  try{await store("object/"+bucket+"/"+path,"POST",payload);return true;}
  catch(e){if(e.status===409 || e.code==="Duplicate")return false;throw e;}
}
async function read(path){
  if(!cloud())return JSON.parse(database().prepare("SELECT payload FROM dh_files WHERE path=?").get(path).payload);
  return store("object/authenticated/"+bucket+"/"+path);
}
async function list(prefix,limit=50,offset=0){
  if(!cloud())return database().prepare("SELECT path FROM dh_files WHERE path GLOB ? ORDER BY path DESC LIMIT ? OFFSET ?").all(prefix+"/*",limit,offset).map(x=>x.path.slice(prefix.length+1));
  return (await store("object/list/"+bucket,"POST",{prefix:prefix+"/",limit,offset,sortBy:{column:prefix==="requests"?"created_at":"name",order:"desc"}})).map(x=>x.name);
}
async function remove(paths){
  if(!paths.length)return;
  if(!cloud()){for(const p of paths)database().prepare("DELETE FROM dh_files WHERE path=?").run(p);return;}
  await store("object/"+bucket,"DELETE",{prefixes:paths});
}
const pad=n=>String(n).padStart(12,"0")+".json";
const folder=uid=>"planner/"+createHash("sha256").update(uid).digest("hex");
export async function latest(uid,previous=false){
  const path=folder(uid);
  const files=await list(path,2);
  const name=files[previous?1:0];
  return name?read(path+"/"+name):{rev:0,data:null};
}
export async function persist(uid,base,data){
  const path=folder(uid);
  if((await latest(uid)).rev!==base)return {conflict:true};
  const rev=base+1;
  if(!await write(path+"/"+pad(rev),{rev,data}))return {conflict:true};
  if(rev>3)await remove([path+"/"+pad(rev-3)]).catch(()=>{});
  return {rev};
}
export async function ticket(kind,details){
  const day=new Date().toISOString().slice(0,10);
  const id=day+"-"+createHash("sha256").update(JSON.stringify([day,kind,details])).digest("hex").slice(0,20);
  const ref="DH-"+id.slice(-10).toUpperCase();
  await write("requests/"+id+".json",{id,ref,kind,...details,created:Date.now() });
  return {ref};
}
export const states=["New","Contacted","Payment details shared","Payment confirmed","Dispatched","Closed","Cancelled"];
export async function recentPrintOrders(limit=24){
  const keys=await list("requests",80,0);
  const items=[];
  for(const name of keys){
    if(items.length>=limit) break;
    const row=await read("requests/"+name);
    if(row.kind!=="Print") continue;
    const path="status/"+row.id;
    const [last]=await list(path,1);
    items.push({...row,...(last?await read(path+"/"+last):{rev:0,state:"New"})});
  }
  return items;
}
export async function queue(page){
  const keys=await list("requests",13,page*12);
  const items=await Promise.all(keys.slice(0,12).map(async name=>{
    const row=await read("requests/"+name);
    const path="status/"+row.id;
    const [last]=await list(path,1);
    return {...row,...(last?await read(path+"/"+last):{rev:0,state:"New"})};
  }));
  return {items,more:keys.length>12};
}
export async function updateTicket(id,rev,state,actor){
  if(!/^\d{4}-\d{2}-\d{2}-[a-f0-9]{20}$/.test(id)||!states.includes(state)||!Number.isSafeInteger(rev)||rev<0)return false;
  const row=await read("requests/"+id+".json");
  if(row.kind!=="Print" && !["New","Contacted","Closed","Cancelled"].includes(state))return false;
  const path="status/"+id;
  const [last]=await list(path,1);
  if((last||pad(0))!==pad(rev))return false;
  return write(path+"/"+pad(rev+1),{rev:rev+1,state,actor,changed:Date.now()});
}

const safeGuideHref = (href) => {
  const h = String(href || "").trim();
  if (!h) return "";
  return (
    /^\/#([0-9]|[1-5][0-9]|6[0-8])\/([0-9]|1[01])$/.test(h) ||
    /^\/cards\?month=([1-9]|1[0-2])$/.test(h) ||
    h === "/?plans=1" ||
    h === "/?print=1#print" ||
    h === "/?help=1#help" ||
    h === "/"
  )
    ? h
    : "";
};

const GUIDE_NOTES_PATH = "guide/notes";
export async function guideNotes() {
  const [name] = await list(GUIDE_NOTES_PATH, 1);
  if (!name) return { rev: 0, items: [] };
  const doc = await read(GUIDE_NOTES_PATH + "/" + name);
  return { rev: doc?.rev || 0, items: Array.isArray(doc?.items) ? doc.items : [] };
}

export async function saveGuideNote(raw, actor) {
  const title = String(raw?.title || "").trim().slice(0, 120);
  const answer = String(raw?.answer || "").trim().slice(0, 1800);
  const keywords = String(raw?.keywords || "")
    .split(/[,\n]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 16);
  const pageRaw = raw?.page === "" || raw?.page === null || raw?.page === undefined ? null : Number(raw.page);
  const page = Number.isInteger(pageRaw) && pageRaw >= -1 && pageRaw < 69 ? pageRaw : null;
  const ctaLabel = String(raw?.ctaLabel || "").trim().slice(0, 50);
  const ctaHref = safeGuideHref(raw?.ctaHref);
  if (!title || !answer) return { error: "Title and guidance text are required." };
  for (let tries = 0; tries < 3; tries++) {
    const cur = await guideNotes();
    const existingId = String(raw?.id || "").trim();
    const id = existingId && /^[a-z0-9-]{8,64}$/i.test(existingId) ? existingId : randomUUID();
    const entry = {
      id,
      title,
      keywords,
      page,
      answer,
      ctaLabel: ctaHref ? ctaLabel || "Open page →" : "",
      ctaHref,
      updatedAt: Date.now(),
      actor: String(actor || "staff").slice(0, 120),
    };
    const rest = cur.items.filter((item) => item.id !== id);
    if (rest.length >= 150) return { error: "Maximum of 150 training notes reached." };
    const items = [entry, ...rest];
    const rev = cur.rev + 1;
    if (await write(GUIDE_NOTES_PATH + "/" + pad(rev), { rev, items })) {
      if (rev > 5) await remove([GUIDE_NOTES_PATH + "/" + pad(rev - 5)]).catch(() => {});
      return { ok: true, id, rev };
    }
  }
  return { error: "Another administrator updated training notes. Please retry." };
}

export async function deleteGuideNote(id, actor) {
  const target = String(id || "").trim();
  if (!target) return false;
  for (let tries = 0; tries < 3; tries++) {
    const cur = await guideNotes();
    const items = cur.items.filter((item) => item.id !== target);
    if (items.length === cur.items.length) return true;
    const rev = cur.rev + 1;
    if (await write(GUIDE_NOTES_PATH + "/" + pad(rev), { rev, items, deletedBy: actor })) {
      if (rev > 5) await remove([GUIDE_NOTES_PATH + "/" + pad(rev - 5)]).catch(() => {});
      return true;
    }
  }
  return false;
}

const chatFolder = (uid) => "guide/chat/" + createHash("sha256").update(uid).digest("hex");
function sanitizeChatMessages(messages) {
  if (!Array.isArray(messages)) return [];
  return messages
    .slice(-30)
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .map((m) => ({
      id: String(m.id || randomUUID()).slice(0, 64),
      role: m.role,
      content: m.content.trim().slice(0, 4000),
      ...(m.role === "assistant" && m.mode ? {
        mode: String(m.mode).slice(0, 40),
        issue: m.issue ? String(m.issue).slice(0, 32) : null,
      } : {}),
      ...(m.role === "assistant" && Array.isArray(m.actions)
        ? {
            actions: m.actions
              .slice(0, 4)
              .filter((a) => a && typeof a.label === "string" && safeGuideHref(a.href))
              .map((a) => ({
                label: a.label.trim().slice(0, 60),
                href: safeGuideHref(a.href),
                ...(a.mode && ["interactive", "founder", "reading", "reminders"].includes(a.mode) ? { mode: a.mode } : {}),
              })),
          }
        : {}),
      at: Number.isFinite(m.at) ? m.at : Date.now(),
    }));
}

export async function loadGuideChat(uid) {
  const path = chatFolder(uid);
  const [name] = await list(path, 1);
  if (!name) return { rev: 0, messages: [] };
  const doc = await read(path + "/" + name);
  return { rev: doc?.rev || 0, messages: Array.isArray(doc?.messages) ? doc.messages : [] };
}

export async function saveGuideChat(uid, messages) {
  const path = chatFolder(uid);
  const clean = sanitizeChatMessages(messages);
  for (let tries = 0; tries < 3; tries++) {
    const cur = await loadGuideChat(uid);
    const rev = cur.rev + 1;
    if (await write(path + "/" + pad(rev), { rev, messages: clean })) {
      if (rev > 3) await remove([path + "/" + pad(rev - 3)]).catch(() => {});
      return { ok: true, rev, messages: clean };
    }
  }
  return { ok: false };
}

export async function clearGuideChat(uid) {
  return saveGuideChat(uid, []);
}
