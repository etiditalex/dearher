(() => {
 const saved=JSON.parse(localStorage.getItem("dh.offline")||"null");
 if(!saved||Date.now()>=saved.expires)return;
 const {book,key}=saved,main=document.querySelector("main"),state=document.querySelector("#state");
 function active(){return Date.now()<saved.expires&&JSON.parse(localStorage.getItem("dh.offline")||"null")?.key===key}
 function check(){if(!active()){main.replaceChildren();state.textContent="Sign in online to continue.";}}
 window.addEventListener("storage",check);window.addEventListener("pageshow",check);setInterval(check,10000);
 state.textContent="Offline · Changes stay in this browser. Reopen online to sync.";
 const select=document.createElement("select"),section=document.createElement("section");
 select.setAttribute("aria-label","Select planner page");
 book.forEach((page,i)=>{if(page.length>1)select.add(new Option(page[0],i))});
 main.append(select,section);
 function render(){
  section.replaceChildren();
  if(!active())return;
  const n=Number(select.value),page=book[n];
  const paragraph=document.createElement("p");paragraph.textContent=page[1];section.append(paragraph);
  const dates=page[2]==="Mon";
  const fields=dates?page.slice(9,-1):page.slice(2);
  fields.forEach((s,i)=>{
   const label=document.createElement("label");label.textContent=dates?page[0]+" · "+s:s;section.append(label);
   if(n===0||n===68)return;
   const field=dates?n+"date"+s:n+"-"+i;
   const input=document.createElement("textarea");input.value=JSON.parse(localStorage.getItem(key)||"{}")[field]||"";
   input.oninput=()=>{
    if(!active())return check();
    try{
     const data=JSON.parse(localStorage.getItem(key)||"{}");data[field]=input.value;
     localStorage.setItem(key,JSON.stringify(data));state.textContent="Saved in this browser. Reopen online to sync.";
    }catch{state.textContent="Storage full. Copy your writing before leaving."}
   };
   label.append(input);
  });
 }
 select.onchange=render;render();
})();
