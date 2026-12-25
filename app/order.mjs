"use server";
import { headers } from "next/headers";
import { after } from "next/server";
import { createHash } from "node:crypto";
import { attempt } from "./storage.mjs";
import { ticket } from "./vault.mjs";
import { mailEnabled, printOrderEmail } from "./mail.mjs";
import { PRINT_PRICE } from "./prices.mjs";

const address = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;

export async function order(data) {
  const fail = {error:"We couldn't confirm your request. Please retry with the same details."};
  const clean = key => typeof data?.[key] === "string" ? data[key].trim().replace(/\s+/g," ") : "";
  const name=clean("name"), email=clean("email").toLowerCase(), phone=clean("phone").replace(/[ ()-]/g,""), town=clean("town"), cover=clean("cover"), qty=Number(clean("qty"));
  if (!name || name.length>80 || !town || town.length>80 || cover.length>160 || !Number.isInteger(qty) || qty<1 || qty>20)
    return {error:"Check your name, delivery town and quantity (1–20)."};
  if (!address.test(email) || email.length>254)
    return {error:"Enter a valid email address."};
  if (!/^\+?\d{9,15}$/.test(phone)) return {error:"Enter a valid phone number with 9 to 15 digits."};
  const hash = s => createHash("sha256").update(s).digest("hex");
  try {
    const h = await headers();
    const ip =
      h.get("x-vercel-forwarded-for") ||
      h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      h.get("x-real-ip") ||
      "local";
    if (await attempt("print-"+hash(ip))>10) return {error:"Please wait 15 minutes before trying again."};
    const details = {name,email,phone,town,qty,cover,subtotal:PRINT_PRICE*qty};
    const result = await ticket("Print", details);
    if (mailEnabled()) {
      try {
        after(async () => {
          await printOrderEmail({ ref: result.ref, ...details });
        });
      } catch {}
    }
    return result;
  } catch {}
  return fail;
}
