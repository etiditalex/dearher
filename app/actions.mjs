"use server";
import {headers,cookies} from "next/headers";
import {user,attempt} from "./storage.mjs";
import {createHash} from "node:crypto";
import {ticket,latest,persist} from "./vault.mjs";
import {valid} from "./records.mjs";
export async function help(data){
  const email=String(data?.email||"").trim().toLowerCase(), message=String(data?.message||"").trim();
  if(!/^[^\s@?#]+@[^\s@?#]+\.[^\s@?#]+$/.test(email)||email.length>254||!message||message.length>1000)return {error:"Check the email address and your message."};
  const ip=(await headers()).get("x-vercel-forwarded-for")||"local";
  if(await attempt("help-"+createHash("sha256").update(ip).digest("hex"))>10)return {error:"Please wait 15 minutes and try again."};
  return ticket("Support",{email,message});
}
export async function sync(reader,mode,base,data){
  const member=await user((await cookies()).get("dh_session")?.value);
  if(!member||reader!==member.id)return {error:"Sign in again to sync."};
  if(mode==="load"||mode==="previous")return latest(member.id,mode==="previous");
  if(mode!=="save"||!Number.isSafeInteger(base)||base<0||!valid(data))throw Error("Invalid planner");
  if(Buffer.byteLength(JSON.stringify(data))>3500000)return {error:"Too large to sync. Export and reduce photos."};
  return persist(member.id,base,data);
}
