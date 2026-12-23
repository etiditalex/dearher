"use server";
import { headers } from "next/headers";
import { createHash } from "node:crypto";
import { attempt } from "./storage.mjs";
import { mailEnabled } from "./mail.mjs";

export async function order(data) {
  const fail = {error:"We couldn't confirm your request. Please retry with the same details."};
  const to = (process.env.DH_ORDER_EMAIL || process.env.DH_ADMIN_EMAIL)?.trim();
  if (!to || !mailEnabled()) return {error:"Orders are temporarily unavailable. Please try again later."};
  const clean = key => typeof data?.[key] === "string" ? data[key].trim().replace(/\s+/g," ") : "";
  const name=clean("name"), phone=clean("phone").replace(/[ ()-]/g,""), town=clean("town"), cover=clean("cover"), qty=Number(clean("qty"));
  if (!name || name.length>80 || !town || town.length>80 || cover.length>160 || !Number.isInteger(qty) || qty<1 || qty>20)
    return {error:"Check your name, delivery town and quantity (1–20)."};
  if (!/^\+?\d{9,15}$/.test(phone)) return {error:"Enter a valid phone number with 9 to 15 digits."};
  const hash = s => createHash("sha256").update(s).digest("hex");
  try {
    const ip=(await headers()).get("x-vercel-forwarded-for") || "local";
    if (await attempt("print-"+hash(ip))>10) return {error:"Please wait 15 minutes before trying again."};
    const id=hash(JSON.stringify([name,phone,town,qty,cover,new Date().toISOString().slice(0,10)]));
    const ref="DH-"+id.slice(0,10).toUpperCase();
    const response=await fetch("https://api.resend.com/emails",{
      method:"POST",signal:AbortSignal.timeout(10000),
      headers:{Authorization:"Bearer "+process.env.RESEND_API_KEY.trim(),"Content-Type":"application/json","Idempotency-Key":"print-"+id},
      body:JSON.stringify({
        from:"Dear Her <"+(process.env.RESEND_FROM_EMAIL?.trim() || "hello@dearher.africa")+">",to:[to],
        subject:ref+" | 2027 physical planner order request",
        text:["Dear Her 2027 + monthly cards",ref,"Customer: "+name,"Phone: "+phone,"Town: "+town,"Copies: "+qty,"Cover names: "+(cover||"None requested"),"Confirm pricing, delivery and payment by phone."].join("\n")
      })
    });
    if (response.ok && (await response.json()).id) return {ref};
  } catch {}
  return fail;
}
