"use client";
import {useState,useRef,useEffect} from "react";
export default function Reader({book,p,order,data,set,mode,url,member,focus,setFocus}){
  const [query,search]=useState(""),[size,resize]=useState(20),[theme,tint]=useState("paper"),[spacing,space]=useState(1.7);
  const [talk,speak]=useState(false),[message,say]=useState("");
  const dialog=useRef(null),pref="dh.display."+member.id;
  const page=book[p].length>30&&book[p][2]==="Mon"?[book[p][0],book[p][1],book[p].slice(9,-1).join(" · "),book[p].at(-1)]:book[p],saved=order.filter(n=>data["mark"+n]),q=query.trim().toLowerCase();
  const line=(n,i)=>"highlight"+n+"-"+i;
  const list=q?order.filter(n=>book[n].some(s=>s.toLowerCase().includes(q))||Object.entries(data).some(([k,v])=>(k.startsWith(n+"-")||k.startsWith(n+"date"))&&typeof v==="string"&&v.toLowerCase().includes(q))):saved;
  const title=n=>n?book[n][0]:"Cover";
  useEffect(()=>{
    try{const s=JSON.parse(localStorage.getItem(pref));if(s){resize(s.size);tint(s.theme);space(s.spacing)}}catch{}
    return ()=>window.speechSynthesis?.cancel();
  },[]);
  useEffect(()=>{
    speak(false);say("");if(data.lastRead!==String(p))set("lastRead",String(p));
    return ()=>window.speechSynthesis?.cancel();
  },[p]);
  function audio(){
    if(!window.speechSynthesis){say("Read aloud is unavailable in this browser.");return}
    if(talk){speechSynthesis.cancel();speak(false);return}
    const voice=new SpeechSynthesisUtterance(page.join(". "));
    voice.lang="en";voice.onend=()=>speak(false);
    voice.onerror=e=>{speak(false);if(!["interrupted","canceled"].includes(e.error))say("Voice unavailable. Check device settings.")};
    speak(true);speechSynthesis.speak(voice);
  }
  return <div className={"dhRead "+theme} style={{fontSize:size,lineHeight:spacing}}>
    <div className="readActions">
      <button onClick={()=>dialog.current.showModal()}>Search &amp; bookmarks</button>
      <button aria-pressed={!!data["mark"+p]} onClick={()=>set("mark"+p,data["mark"+p]?"":"yes")}>{data["mark"+p]?"Bookmarked ✓":"Bookmark"}</button>
      <button onClick={audio}>{talk?"Stop audio":"Read aloud"}</button>
      <button onClick={()=>setFocus(!focus)}>{focus?"Exit focus":"Focus"}</button>
      <button onClick={()=>mode(false)}>Original page</button>
    </div>
    <dialog className="dhTools" ref={dialog} aria-label="Reading preferences and search">
      <button onClick={()=>dialog.current.close()}>Close ×</button>
      <h2>Reading settings</h2>
      <label>Text size · {size}px<input type="range" min="16" max="36" value={size} onChange={e=>resize(+e.target.value)}/></label>
      <label>Line spacing<input type="range" min="1.4" max="2.4" step=".1" value={spacing} onChange={e=>space(+e.target.value)}/></label>
      <label>Background<select value={theme} onChange={e=>tint(e.target.value)}>{["paper","sepia","night"].map(t=><option key={t}>{t}</option>)}</select></label>
      <button onClick={()=>{try{localStorage.setItem(pref,JSON.stringify({size,theme,spacing}));dialog.current.close()}catch{say("Preferences apply for this visit.")}}}>Save settings</button>
      <label>Search pages and written answers<input type="search" value={query} onChange={e=>search(e.target.value)}/></label>
      <p>{q?"Matches":"Bookmarks"} · {list.length}</p>
      {list.map(n=><a key={n} href={url(n)} onClick={()=>dialog.current.close()}>{order.indexOf(n)+1}. {title(n)}{book[n].length===1?" · Premium":""}</a>)}
    </dialog>
    <small role="status">{message}</small>
    <h1>{p?page[0]:"Dear Her"}</h1>
    <small>Tap a passage to highlight it. Tap again to remove.</small>
    {page.slice(1).map((s,i)=><div key={i}>
      <button className="passage" aria-pressed={!!data[line(p,i)]} onClick={()=>set(line(p,i),data[line(p,i)]?"":"yes")}>{s.replace("BecomingHer","Becoming Her")}</button>
      {i>0&&data[p+"-"+(i-1)]&&<blockquote>{data[p+"-"+(i-1)]}</blockquote>}
    </div>)}
  </div>
}
