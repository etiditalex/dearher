"use client";
import {useState} from "react";
import { PRINT_PRICE, formatKsh } from "./prices.mjs";
import set from "./print0.jpeg";
import cover from "./print1.jpeg";
import inside from "./print2.jpeg";

const views = [[set,"Planner & cards"],[cover,"Cover"],[inside,"Inside"]];
export default function Print({submitOrder, defaultEmail=""}) {
  const [count,quantity]=useState(1);
  const [index,select]=useState(0);
  const [busy,wait]=useState(false);
  const [result,show]=useState({});
  async function send(event) {
    event.preventDefault();
    if(busy) return;
    const data=Object.fromEntries(new FormData(event.currentTarget));
    wait(true);
    try { show(await submitOrder(data)); }
    catch { show({error:"We couldn't confirm your request. Please retry with the same details."}); }
    finally { wait(false); }
  }
  return <section id="print" aria-labelledby="paperTitle">
    <div>
      <div className="paperPhoto">
        <img className={index===1?"closed":""} src={views[index][0].src} loading="lazy" alt={["Open Dear Her 2027 planner with monthly cards","Brown planner cover with gold-tone clasp","Ring binder with card slots and 2027 title page"][index]}/>
      </div>
      <div className="paperTabs">{views.map(([,label],i)=><button key={label} aria-pressed={index===i} onClick={()=>select(i)}>{label}</button>)}</div>
    </div>
    <div>
      <strong>2027 · PRINT EDITION</strong>
      <h2 id="paperTitle">Dear Her, on paper</h2>
      <p>Write your plans by hand and start each month with a card for prayer and reflection. Make the planner yours with a name on the cover.</p>
      <p style={{marginTop:14}}><b>{formatKsh(PRINT_PRICE)}</b> per personalised planner with monthly cards. Delivery quoted separately.</p>
      <details>
        <summary>Order a physical copy</summary>
        {result.ref ? <p role="status">Request sent · <b>{result.ref}</b><br/>We’ve received your order request and will contact you by email or phone to confirm delivery and share payment details. No payment has been taken.</p> :
        <form onSubmit={send}>
          <fieldset disabled={busy}>
            <label>Your name<input name="name" autoComplete="name" required maxLength={80}/></label>
            <label>Email address<input name="email" type="email" autoComplete="email" defaultValue={defaultEmail} required maxLength={254}/></label>
            <label>Phone number<input name="phone" type="tel" autoComplete="tel" required maxLength={24}/></label>
            <div><label>Delivery town<input name="town" required maxLength={80} autoComplete="address-level2"/></label>
            <label>Copies<input type="number" name="qty" defaultValue="1" onChange={e=>quantity(e.target.valueAsNumber)} required min="1" max="20"/></label></div>
            <label>Cover name(s) · optional<input name="cover" maxLength={160} placeholder="Separate names with commas"/></label>
            {Number.isInteger(count)&&count>0&&count<=20&&<b aria-live="polite">Subtotal · {formatKsh(count*PRINT_PRICE)}</b>}
            <small>We’ll email your order reference and contact you to confirm delivery and share payment details. No payment is due now.</small>
            {result.error && <p role="alert">{result.error}</p>}
            <button className="join">{busy?"Sending…":"Send order request"}</button>
          </fieldset>
        </form>}
      </details>
    </div>
  </section>
}
