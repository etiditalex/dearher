"use server";
import { headers, cookies } from "next/headers";
import { after } from "next/server";
import { user, attempt, updateName, changePassword } from "./storage.mjs";
import { mailEnabled, supportRequestEmail } from "./mail.mjs";
import { createHash } from "node:crypto";
import { ticket, latest, persist } from "./vault.mjs";
import { valid } from "./records.mjs";

async function clientIp() {
  const h = await headers();
  return (
    h.get("x-vercel-forwarded-for") ||
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    "local"
  );
}

export async function help(data) {
  const email = String(data?.email || "")
      .trim()
      .toLowerCase(),
    message = String(data?.message || "").trim();
  if (
    !/^[^\s@?#]+@[^\s@?#]+\.[^\s@?#]+$/.test(email) ||
    email.length > 254 ||
    !message ||
    message.length > 1000
  )
    return { error: "Check the email address and your message." };
  const ip = await clientIp();
  if (
    (await attempt("help-" + createHash("sha256").update(ip).digest("hex"))) >
    10
  )
    return { error: "Please wait 15 minutes and try again." };
  const result = await ticket("Support", { email, message });
  if (mailEnabled() && result?.ref) {
    try {
      after(async () => {
        await supportRequestEmail({ ref: result.ref, email, message });
      });
    } catch {}
  }
  return result;
}
export async function sync(reader, mode, base, data) {
  const member = await user((await cookies()).get("dh_session")?.value);
  if (!member || reader !== member.id) return { error: "Sign in again to sync." };
  if (mode === "load" || mode === "previous")
    return latest(member.id, mode === "previous");
  if (mode !== "save" || !Number.isSafeInteger(base) || base < 0 || !valid(data))
    throw Error("Invalid planner");
  if (Buffer.byteLength(JSON.stringify(data)) > 3500000)
    return { error: "Too large to sync. Export and reduce photos." };
  return persist(member.id, base, data);
}
export async function saveCardEntry(month, patch) {
  const member = await user((await cookies()).get("dh_session")?.value);
  if (!member) return { error: "Sign in again to sync." };
  const m = Number(month);
  if (!Number.isInteger(m) || m < 1 || m > 12)
    return { error: "Invalid month." };
  if (m > 1 && member.plan !== "premium")
    return { error: "Premium membership required for this card." };
  const updates = {};
  if (patch && typeof patch.note === "string") updates["card" + m] = patch.note;
  if (patch && typeof patch.art === "string") updates["cardArt" + m] = patch.art;
  if (!Object.keys(updates).length) return { ok: true };
  for (let tries = 0; tries < 3; tries++) {
    const cur = await latest(member.id);
    const merged = { ...(cur.data || {}), ...updates };
    if (!valid(merged)) return { error: "Invalid card entry." };
    if (Buffer.byteLength(JSON.stringify(merged)) > 3500000)
      return { error: "Too large to sync. Export and reduce photos." };
    const result = await persist(member.id, cur.rev || 0, merged);
    if (!result.conflict) return { ok: true, rev: result.rev };
  }
  return { error: "Another device updated your planner. Please retry." };
}
export async function saveProfileName(rawName) {
  const token = (await cookies()).get("dh_session")?.value;
  const saved = await updateName(token, rawName);
  if (!saved) return { error: "Enter a name up to 60 characters." };
  return { name: saved };
}
export async function updatePassword(input) {
  const token = (await cookies()).get("dh_session")?.value;
  const current = String(input?.current || "");
  const next = String(input?.next || "");
  const confirm = String(input?.confirm || "");
  if (next.length < 10 || next.length > 128)
    return { error: "New password must be 10 to 128 characters." };
  if (next !== confirm)
    return { error: "New passwords do not match. Please repeat it." };
  const res = await changePassword(token, current, next);
  if (res === "limited")
    return { error: "Too many attempts. Try again in 15 minutes." };
  if (!res)
    return {
      error:
        "Current password is incorrect. If you signed up with Google, sign out and use Forgot password to set one.",
    };
  return { ok: true };
}
