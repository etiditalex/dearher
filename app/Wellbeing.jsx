"use client";
import {useState,useEffect} from "react";
export default function Wellbeing({data,set,m,month,calendar,book,start,sample=false}){
 const [day,choose]=useState(1);
 useEffect(()=>{
  const now=new Date();
  if(now.getFullYear()===2027&&now.getMonth()===m)choose(now.getDate());
 },[m]);
 const days=calendar(m), d=Math.min(day,days.length), suffix=n=>String(m+1).padStart(2,"0")+String(n).padStart(2,"0");
 const count=days.filter(({day})=>data["habit"+suffix(day)]).length;
 const mood=data["mood"+suffix(d)]||"";
 let streak=0;
 for(let n=d;n>0&&data["habit"+suffix(n)];n--)streak++;
 return <details className="dhHabit paper">
   <summary>Daily check-in · {month}{mood?" · "+mood:""} · {count} of {days.length} days</summary>
   <p>{book[start+1][1]}</p>
   <label>Day<select value={d} onChange={e=>choose(+e.target.value)}>{days.map(({day})=><option key={day} value={day}>{day} {month}</option>)}</select></label>
   <label>How do I feel?<select value={mood} disabled={sample} onChange={e=>set("mood"+suffix(d),e.target.value)}>{["","Joyful","Calm","Okay","Tired","Overwhelmed"].map(s=><option key={s} value={s}>{s||"Choose a mood"}</option>)}</select></label>
   <label>My daily habit<input placeholder="Write one thing I’m grateful for" value={data.habitName||""} readOnly={sample} onChange={e=>set("habitName",e.target.value)}/></label>
   <label><input type="checkbox" disabled={sample} checked={!!data["habit"+suffix(d)]} onChange={e=>set("habit"+suffix(d),e.target.checked?"yes":"")}/> Completed · {streak} consecutive days this month</label>
   <progress value={count} max={days.length} aria-label="Habit progress"/>
   <p>2027 · {Object.keys(data).filter(k=>/^habit\d{4}$/.test(k)&&data[k]).length} habit days · {Object.keys(data).filter(k=>k.endsWith("done")&&data[k]&&data[k.slice(0,-4)]?.trim()).length} weekly actions completed</p>
 </details>
}
