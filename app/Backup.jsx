"use client";
import {useEffect,useRef,useState} from "react";
import {valid} from "./records.mjs";
import {sync} from "./actions.mjs";
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)))).join(".");
export default function Backup({member,data,replace,download,canDownload=true,book,ready,onStatus}){
  const key="dearher.2027."+member.id;
  const [enabled,enable]=useState(true),[status,setStatus]=useState(""),[remote,conflict]=useState(null),[offline,offlineSet]=useState(false);
  const say=(message)=>{setStatus(message);onStatus?.(message);};
  const now=useRef(data), busy=useRef(false), retry=useRef(null), dialog=useRef(null), justAccepted=useRef(false), firstRun=useRef(true);
  now.current=data;
  const syncAllowed=()=>localStorage.getItem(key+".sync")!=="no";
  function mirrorCards(copyData){
    const cardPrefix="dearher:cards:2027:"+member.id+":";
    const cardArtPrefix=cardPrefix+"art:";
    for(let i=1;i<=12;i++){
      if(typeof copyData["card"+i]==="string")localStorage.setItem(cardPrefix+i,copyData["card"+i]);
      else localStorage.removeItem(cardPrefix+i);
      if(typeof copyData["cardArt"+i]==="string")localStorage.setItem(cardArtPrefix+i,copyData["cardArt"+i]);
      else localStorage.removeItem(cardArtPrefix+i);
    }
  }
  function localOnly(){
    localStorage.setItem(key+".sync","no");enable(false);conflict(null);say("Cloud sync off. Existing backups remain.");
  }
  async function accept(copy){
    if(!valid(copy.data))throw Error();
    const before=now.current;
    const text=JSON.stringify(copy.data),hash=await digest(text);
    if(before!==now.current || !syncAllowed()){say("Changes detected. Retry sync.");return;}
    localStorage.setItem(key,text);
    mirrorCards(copy.data);
    localStorage.setItem(key+".base",JSON.stringify({rev:copy.rev,hash}));
    justAccepted.current=true;
    replace(copy.data);conflict(null);say("Saved to cloud");
  }
  async function reconcile(force=false){
    if(!navigator.onLine){say("Offline · saved on this browser");return;}
    if(!ready||!enabled||(!force&&remote))return;
    if(busy.current){if(!force)retry.current=()=>reconcile();return;}
    busy.current=true;
    try{
      const snapshot=now.current;
      if(!valid(snapshot)){say("Invalid data. Download a backup before continuing.");return;}
      const text=JSON.stringify(snapshot);
      if(localStorage.getItem(key)!==text){say("Local copy changed. Export before reloading.");return;}
      const hash=await digest(text),base=JSON.parse(localStorage.getItem(key+".base")||"{}");
      const changed=base.hash!==hash;
      const rev=base.rev||0;
      const defaultName=member.name==="Reader"?"":member.name;
      const hasLocalContent=Boolean(base.hash)||Object.entries(snapshot).some(([k,v])=>k==="1-0"?Boolean(v)&&v!==defaultName&&v!==member.name:Boolean(v));
      const other=force?remote:await sync(member.id,"load");
      if(!syncAllowed()||now.current!==snapshot||localStorage.getItem(key)!==text)return;
      if(other.error){say(other.error);return;}
      if(other.rev!==rev&&!force){
        if(!other.data){say("Cloud backup missing. Export a copy before reconnecting.");return;}
        if(changed && JSON.stringify(other.data)!==text && hasLocalContent){
          conflict(other);say("Two different copies. Choose one in Backup.");return;
        }
        await accept(other);return;
      }
      if(!changed&&!force){say(other.rev?"Saved to cloud":"Cloud sync ready");return;}
      if(!other.rev&&!hasLocalContent&&!force){say("Cloud sync ready");return;}
      say("Saving to cloud…");
      const result=await sync(member.id,"save",other.rev,snapshot);
      if(result.error){say(result.error);return;}
      if(result.conflict){conflict(null);say("Another device updated the planner. Retry sync.");return;}
      localStorage.setItem(key+".base",JSON.stringify({rev:result.rev,hash}));
      conflict(null);say(now.current===snapshot?"Saved to cloud":"Changes pending");
    }catch{say("Sync paused. Saved on this browser.");}
    finally{busy.current=false;const next=retry.current;retry.current=null;next?.();}
  }
  useEffect(()=>{
    try{
      enable(localStorage.getItem(key+".sync")!=="no");
      const savedOffline=JSON.parse(localStorage.getItem("dh.offline")||"null")?.key===key;
      offlineSet(savedOffline);
      if(savedOffline)localStorage.setItem("dh.offline",JSON.stringify({key,book,expires:member.expires}));
    }catch{}
  },[key,book,member.expires]);
  useEffect(()=>{
    if(!enabled||!ready)return;
    const run=()=>{if(!document.hidden)reconcile()};
    const flush=()=>{if(document.hidden)reconcile()};
    if(justAccepted.current){justAccepted.current=false;}
    else if(!remote)say(firstRun.current?"Syncing…":"Saving to cloud…");
    const delay=firstRun.current?150:900;
    firstRun.current=false;
    const timer=setTimeout(run,delay),poll=setInterval(run,60000);
    window.addEventListener("offline",run);
    window.addEventListener("online",run);
    window.addEventListener("focus",run);
    document.addEventListener("visibilitychange",flush);
    return ()=>{
      retry.current=null;clearTimeout(timer);clearInterval(poll);
      window.removeEventListener("offline",run);
      window.removeEventListener("online",run);
      window.removeEventListener("focus",run);
      document.removeEventListener("visibilitychange",flush);
    };
  },[enabled,ready,data,remote]);
  function restore(d){
    if(!valid(d)||!Object.keys(d).length){say("Choose a valid Dear Her backup.");return;}
    if(!confirm(canDownload?"Replace this planner with the selected copy? A JSON copy of your current entries will download first.":"Replace this planner with the selected copy?"))return;
    if(canDownload)download();
    localStorage.setItem(key,JSON.stringify(d));
    mirrorCards(d);
    replace(d);say("Restored. Check your entries.");
  }
  async function offlineMode(){
    try{
      if(offline){localStorage.removeItem("dh.offline");offlineSet(false);return;}
      if(!confirm("On a private device only. Anyone using this browser offline can see your saved pages and notes until sign-out or session expiry."))return;
      await navigator.serviceWorker.register("/sw.js");
      await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(reject,12000))]);
      localStorage.setItem("dh.offline",JSON.stringify({key,book,expires:member.expires}));offlineSet(true);
    } catch {say("Offline setup failed. Check browser support and available space.");}
  }
  return <div className={"backupBar"+(remote?" hasConflict":"")}>
    <button onClick={()=>dialog.current.showModal()}>{remote?"Resolve backup conflict":"Backup & offline"}</button>
    <small role="status">{enabled?status||"Connecting…":"Browser only"}</small>
    <dialog className="dhTools" ref={dialog} aria-label="Your planner backups" onClick={e=>{if(e.target===e.currentTarget)dialog.current.close()}}>
      <button onClick={()=>dialog.current.close()}>Close ×</button>
      <h2>Keep your planner safe</h2>
      <p>Your planner entries, photos, colouring pages, reading marks and monthly cards save automatically to your account in the cloud and stay cached on this browser.</p>
      <p role="status">{status}</p>
      <button onClick={()=>{try{if(enabled)localOnly();else {localStorage.setItem(key+".sync","yes");enable(true);say("Connecting…")}}catch{say("Browser storage unavailable.")}}}>{enabled?"Turn off sync":"Enable cloud sync"}</button>
      {enabled&&<button onClick={()=>reconcile()}>Sync now</button>}
      {enabled&&remote&&<div><p>Export this device’s copy before choosing. The other copy will be replaced.</p>
        <button onClick={()=>accept(remote).catch(()=>say("Cannot restore. Check storage."))}>Use cloud copy</button>
        <button onClick={()=>reconcile(true)}>Keep this device’s copy</button></div>}
      <hr/>{canDownload?<button onClick={download}>Download JSON backup</button>:<p>Download the copy after Premium is marked paid in the admin dashboard.</p>}
      <label>Restore a backup<input type="file" accept=".json" onChange={async e=>{
        const f=e.target.files[0];e.target.value="";if(!f)return;
        try{if(f.size>12000000)throw Error();restore(JSON.parse(await f.text()))}catch{say("Cannot restore. Check the backup file and device storage.")}
      }}/></label>
      {enabled&&!remote&&<button onClick={async()=>{try{const old=await sync(member.id,"previous");if(old.data)restore(old.data);else say("No earlier backup found.")}catch{say("Cannot load previous version.")}}}>Restore previous cloud version</button>}
      <hr/><button onClick={offlineMode}>{offline?"Remove offline access":"Save pages for offline use"}</button>
      <p>Open Dear Her from the home screen to read and edit prompts offline. Reopen online to sync. Photos, cards and reminders require the full app.</p>
      <a href="/?help=1#help">Support &amp; privacy</a>
    </dialog>
  </div>
}
