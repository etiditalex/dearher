"use client";
import {useState,useRef,useEffect} from "react";
export default function Reader({book,p,order,data,set,mode,url,member,focus,setFocus}){
  const [query,search]=useState(""),[size,resize]=useState(20),[theme,tint]=useState("paper"),[spacing,space]=useState(1.7);
  const [talk,speak]=useState(false),[message,say]=useState("");
  const dialog=useRef(null),pref="dh.display."+member.id;
  const isCalendar=book[p].length>30&&book[p][2]==="Mon";
  const page=isCalendar?[book[p][0],book[p][1],book[p].slice(9,-1).join(" · "),book[p].at(-1)]:book[p],saved=order.filter(n=>data["mark"+n]),q=query.trim().toLowerCase();
  const line=(n,i)=>"highlight"+n+"-"+i;
  const list=q?order.filter(n=>book[n].some(s=>s.toLowerCase().includes(q))||Object.entries(data).some(([k,v])=>(k.startsWith(n+"-")||k.startsWith(n+"date"))&&typeof v==="string"&&v.toLowerCase().includes(q))):saved;
  const title=n=>n?book[n][0]:"Cover";
  const dateNotes=isCalendar?book[p].slice(9,-1).map(d=>[d,data[p+"date"+d]]).filter(([,v])=>v?.trim()):[];
  useEffect(()=>{
    try{const s=JSON.parse(localStorage.getItem(pref));if(s){if(s.size)resize(s.size);if(s.theme)tint(s.theme);if(s.spacing)space(s.spacing)}}catch{}
    return ()=>window.speechSynthesis?.cancel();
  },[pref]);
  useEffect(()=>{
    speak(false);say("");if(data.lastRead!==String(p))set("lastRead",String(p));
    return ()=>window.speechSynthesis?.cancel();
  },[p]);
  useEffect(()=>{
    if(!focus)return;
    const onKey=e=>{if(e.key==="Escape"&&!dialog.current?.open)setFocus(false)};
    window.addEventListener("keydown",onKey);
    return ()=>window.removeEventListener("keydown",onKey);
  },[focus,setFocus]);
  function persistPrefs(next){
    try{localStorage.setItem(pref,JSON.stringify(next))}catch{say("Preferences apply for this visit.")}
  }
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
      <button aria-label="Search and bookmarks" onClick={()=>dialog.current.showModal()}><span className="readFull">Search &amp; bookmarks</span><span className="readShort">Search</span></button>
      <button aria-pressed={!!data["mark"+p]} aria-label={data["mark"+p]?"Bookmarked":"Bookmark"} onClick={()=>set("mark"+p,data["mark"+p]?"":"yes")}><span className="readFull">{data["mark"+p]?"Bookmarked ✓":"Bookmark"}</span><span className="readShort">{data["mark"+p]?"Saved":"Mark"}</span></button>
      <button aria-label={talk?"Stop audio":"Read aloud"} onClick={audio}><span className="readFull">{talk?"Stop audio":"Read aloud"}</span><span className="readShort">{talk?"Stop":"Audio"}</span></button>
      <button aria-label={focus?"Exit focus":"Focus"} onClick={()=>setFocus(!focus)}><span className="readFull">{focus?"Exit focus":"Focus"}</span><span className="readShort">{focus?"Exit":"Focus"}</span></button>
      <button aria-label="Original page" onClick={()=>{setFocus(false);mode(false)}}><span className="readFull">Original page</span><span className="readShort">Original</span></button>
    </div>
    <dialog className="dhTools" ref={dialog} aria-label="Reading preferences and search" onClick={e=>{if(e.target===e.currentTarget)dialog.current.close()}}>
      <button onClick={()=>dialog.current.close()}>Close ×</button>
      <h2>Reading settings</h2>
      <label>Text size · {size}px<input type="range" min="16" max="36" value={size} onChange={e=>{const v=+e.target.value;resize(v);persistPrefs({size:v,theme,spacing})}}/></label>
      <label>Line spacing<input type="range" min="1.4" max="2.4" step=".1" value={spacing} onChange={e=>{const v=+e.target.value;space(v);persistPrefs({size,theme,spacing:v})}}/></label>
      <label>Background<select value={theme} onChange={e=>{const v=e.target.value;tint(v);persistPrefs({size,theme:v,spacing})}}>{["paper","sepia","night"].map(t=><option key={t}>{t}</option>)}</select></label>
      <button onClick={()=>{persistPrefs({size,theme,spacing});dialog.current.close()}}>Done</button>
      <label>Search pages and written answers<input type="search" value={query} onChange={e=>search(e.target.value)}/></label>
      <p>{q?"Matches":"Bookmarks"} · {list.length}</p>
      {list.map(n=><a key={n} href={url(n)} onClick={()=>dialog.current.close()}>{order.indexOf(n)+1}. {title(n)}{book[n].length===1?" · Premium":""}</a>)}
    </dialog>
    <small role="status">{message}</small>
    <h1>{p?page[0]:"Dear Her"}</h1>
    <small>Tap a passage to highlight it. Tap again to remove.</small>
    {page.slice(1).map((s,i)=><div key={i}>
      <button className="passage" aria-pressed={!!data[line(p,i)]} onClick={()=>set(line(p,i),data[line(p,i)]?"":"yes")}>{s.replace("BecomingHer","Becoming Her")}</button>
      {!isCalendar&&i>0&&data[p+"-"+(i-1)]&&<blockquote>{data[p+"-"+(i-1)]}</blockquote>}
      {isCalendar&&i===page.length-2&&dateNotes.map(([d,note])=><blockquote key={d}><strong>{d} {book[p][0].split(" ")[0]}:</strong> {note}</blockquote>)}
    </div>)}
  </div>
}
