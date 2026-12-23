"use server";
import { headers } from "next/headers";
import { createHash } from "node:crypto";
import { attempt } from "./storage.mjs";
import { ticket } from "./vault.mjs";

export async function order(data) {
  const fail = {error:"We couldn't confirm your request. Please retry with the same details."};
  const clean = key => typeof data?.[key] === "string" ? data[key].trim().replace(/\s+/g," ") : "";
  const name=clean("name"), phone=clean("phone").replace(/[ ()-]/g,""), town=clean("town"), cover=clean("cover"), qty=Number(clean("qty"));
  if (!name || name.length>80 || !town || town.length>80 || cover.length>160 || !Number.isInteger(qty) || qty<1 || qty>20)
    return {error:"Check your name, delivery town and quantity (1–20)."};
  if (!/^\+?\d{9,15}$/.test(phone)) return {error:"Enter a valid phone number with 9 to 15 digits."};
  const hash = s => createHash("sha256").update(s).digest("hex");
  try {
    const ip=(await headers()).get("x-vercel-forwarded-for") || "local";
    if (await attempt("print-"+hash(ip))>10) return {error:"Please wait 15 minutes before trying again."};
    return await ticket("Print",{name,phone,town,qty,cover,subtotal:3000*qty});
  } catch {}
  return fail;
}
