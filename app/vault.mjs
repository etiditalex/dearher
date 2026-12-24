import { db } from "./accounts.mjs";
import { cloud } from "./storage.mjs";
import { createHash } from "node:crypto";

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
