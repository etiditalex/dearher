import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { staff } from "./staff.mjs";
import { queue, states, updateTicket } from "../vault.mjs";
async function change(form) {
  "use server";
  const actor=await staff((await cookies()).get("dh_staff")?.value);
  if(!actor) redirect("/admin");
  const ok=await updateTicket(form.get("id"),Number(form.get("rev")),form.get("state"),actor).catch(()=>false);
  redirect("/admin?inbox=1&page="+(Number(form.get("page"))||0)+"&notice="+(ok?"ok":"retry"));
}
const when=t=>new Date(t).toLocaleString("en-KE",{timeZone:"Africa/Nairobi"});
export default async function Inbox({page,notice}){
  const result=await queue(page).catch(()=>null);
  return <main style={{maxWidth:900,margin:"auto",padding:"30px 5%",overflowWrap:"anywhere"}}>
    <a href="/admin">← Membership &amp; Premium requests</a>
    <h1>Print &amp; support</h1>
    <p>Contact customers directly. Share payment details privately and verify funds before marking an order paid. Times shown in Nairobi.</p>
    {notice&&<p role="status">{notice==="ok"?"Status saved.":"Update failed or another administrator made a change. Check the current status."}</p>}
    {!result?<p role="alert">Unable to load requests. Refresh to retry.</p>:!result.items.length&&<p>No requests on this page.</p>}
    {result?.items.map(r=><section key={r.id} style={{background:"white",padding:"1.2rem",borderRadius:16,marginBlock:14}}>
      <small>{r.ref} · {when(r.created)}</small>
      <h2>{r.kind} · {r.state}</h2>
      {r.kind==="Print"?<>
        <b>{r.name} · <a href={"tel:"+r.phone}>{r.phone}</a>{r.email && <> · <a href={"mailto:"+encodeURIComponent(r.email)}>{r.email}</a></>} · {r.town}</b>
        <p>{r.qty} × 2027 package · KSh {r.subtotal.toLocaleString("en-KE")} before delivery</p>
        <p>Cover names · {r.cover||"None requested"}</p>
      </>:<><a href={"mailto:"+encodeURIComponent(r.email)}>{r.email}</a><p>{r.message}</p></>}
      {r.changed&&<small>Updated by {r.actor} · {when(r.changed)}</small>}
      <form action={change} style={{display:"flex",gap:12,flexWrap:"wrap",marginTop:14}}>
        <input type="hidden" name="page" value={page}/><input type="hidden" name="id" value={r.id}/><input type="hidden" name="rev" value={r.rev}/>
        <select name="state" aria-label={"Status for "+r.ref} defaultValue={r.state} style={{maxWidth:"100%",fontSize:16}}>
          {states.filter(s=>r.kind==="Print"||["New","Contacted","Closed","Cancelled"].includes(s)).map(s=><option key={s}>{s}</option>)}
        </select>
        <button className="btn">Save status</button>
      </form>
    </section>)}
    {page>0&&<a href={"/admin?inbox=1&page="+(page-1)}>← Previous · </a>}
    {result?.more&&<a href={"/admin?inbox=1&page="+(page+1)}>Next →</a>}
  </main>
}
