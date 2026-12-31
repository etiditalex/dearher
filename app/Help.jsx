"use client";
import {useState} from "react";
import {help} from "./actions.mjs";
import { PREMIUM_PRICE, PRINT_PRICE, formatKsh } from "./prices.mjs";
export default function Help({ defaultEmail = "", signedIn = false }){
  const [response,show]=useState(""),[busy,wait]=useState(false);
  async function send(e){
    e.preventDefault();const form=e.currentTarget;
    wait(true);
    try{
      const res=await help(Object.fromEntries(new FormData(form)));
      if(res.ref){form.reset();show("Request received · "+res.ref+". We’ll reply by email.");}
      else show(res.error);
    }catch{show("Unable to confirm receipt. Please retry.");}
    finally{wait(false)}
  }
  return <section id="help">
    <h2>Choose your edition</h2>
    <div className="dhOptions">
      <div><h3>Free trial · 7 days</h3><p>Set your vision, write a letter and try January’s plans and monthly card for 7 days. Print and download the copy after Premium is marked paid.</p><a href={signedIn ? "/" : "/?signup=1"}>{signedIn ? "Open planner →" : "Start free →"}</a></div>
      <div><h3>Premium · {formatKsh(PREMIUM_PRICE)}</h3><p>Open all twelve months, cards, life areas and the year-end review. Sign in, choose Explore Premium and request access. Payment details are shared privately. After we mark Premium paid, you can print and download your copy.</p><a href={signedIn ? "/?plans=1" : "/?login=1"}>{signedIn ? "Explore Premium →" : "Sign in →"}</a></div>
      <div><h3>Print · {formatKsh(PRINT_PRICE)}</h3><p>A personalised 2027 planner with monthly cards. Delivery quoted separately.</p><a href="#print">Order a copy →</a></div>
    </div>
    <p className="sampleLead">Want to see a finished year first? <a href="/sample">Open the filled 2027 sample</a>. It is read only and stays separate from your own planner.</p>
    <h2>From the founder</h2>
    <p>Esther Kibandi created Dear Her to give women a place to pray, plan and reflect. Start with one question from the planner.</p>
    <blockquote>What do I give myself permission to do?</blockquote>
    <h2>Help &amp; policies</h2>
    <details><summary>How do payments and delivery work?</summary><p>Premium is {formatKsh(PREMIUM_PRICE)} and the print edition is {formatKsh(PRINT_PRICE)}. Requests go to our team. We contact you directly to confirm your order, payment instructions, delivery fees and timing. Check the cover spelling before confirming. Premium opens after payment verification. Print and download of the copy stay closed until Premium is marked paid in the admin dashboard. No money is collected on this site.</p></details>
    <details><summary>Terms, changes and refunds</summary><p>Each digital edition is for personal use. Keep your login private and ask before redistributing material. Request a change, cancellation or refund below with your reference. Tell us promptly about printing errors, damage or access problems. We’ll review your request and explain the options before proceeding. Confirm applicable terms before paying.</p></details>
    <details><summary>Privacy and account deletion</summary><p>We use account details for access, contact details for orders and support, and Resend for account emails and scheduled reminders. Google sign-in and calendar links are optional. Journal data starts in this browser. Enabling sync sends planner entries and images to private account storage hosted on Supabase. Turning it off leaves existing backups in place. Open the planner to include card notes in backups. Reminder controls stay on this device. Downloaded backups can be read by anyone with the file.</p><p>To request access, corrections or deletion, use your registered email below. We’ll verify ownership before acting. Clear browser data separately on shared devices after exporting your work.</p></details>
    <details><summary>Can I use Dear Her offline?</summary><p>On a private device open Backup &amp; offline and save pages for offline use. Add the website to your home screen from your browser menu. Open it online again before your session expires. Reconnect to sync if enabled.</p></details>
    <form onSubmit={send}>
      <h3>Contact support</h3>
      <label>Reply email<input type="email" required autoComplete="email" maxLength={254} name="email" defaultValue={defaultEmail}/></label>
      <label>How can we help?<textarea name="message" required maxLength={1000} rows={4}/></label>
      <small>Include your reference if you have one. Never share passwords, PINs or payment card details.</small>
      <button className="join" disabled={busy}>{busy?"Sending…":"Send request"}</button>
      <p role="status">{response}</p>
    </form>
  </section>
}
