import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { verifyGoogle } from "../google.mjs";
import { db } from "../accounts.mjs";
import { api, cloud, attempt } from "../storage.mjs";
const hash = (s) => createHash("sha256").update(s).digest("hex");
const fingerprint = (t) =>
  hash(t + "|" + process.env.DH_ADMIN_EMAIL + "|" + process.env.DH_ADMIN_HASH);
export const configured = () =>
  !!process.env.DH_ADMIN_EMAIL &&
  /^[a-f0-9]{64}$/.test(process.env.DH_ADMIN_HASH || "");
export async function staffLogin(email, password) {
  if (
    !configured() ||
    email.trim().toLowerCase() !== process.env.DH_ADMIN_EMAIL.toLowerCase()
  )
    return null;
  if ((await attempt(hash("staff:" + email.trim().toLowerCase()))) > 10)
    return null;
  if (
    !timingSafeEqual(
      Buffer.from(hash(password)),
      Buffer.from(process.env.DH_ADMIN_HASH),
    )
  )
    return null;
  return issueStaffSession();
}
export async function staffGoogleLogin(credential, nonce) {
  if (!configured()) return null;
  const identity = await verifyGoogle(
    credential, process.env.GOOGLE_CLIENT_ID?.trim(), nonce, true,
  );
  if (!identity || identity.email !== process.env.DH_ADMIN_EMAIL.toLowerCase())
    return null;
  return issueStaffSession();
}
async function issueStaffSession() {
  const t = randomBytes(32).toString("hex"),
    token = fingerprint(t),
    expires = Date.now() + 28800000;
  if (cloud()) {
    await api("dh_staff_sessions?expires=lt." + Date.now(), "DELETE");
    await api("dh_staff_sessions", "POST", { token, expires });
  } else {
    db().prepare("delete from staff_sessions where expires<=?").run(Date.now());
    db().prepare("insert into staff_sessions values(?,?)").run(token, expires);
  }
  return t;
}
export async function staff(t) {
  if (!configured() || !t) return null;
  const k = fingerprint(t);
  const row = cloud()
    ? (
        await api(
          "dh_staff_sessions?select=expires&token=eq." +
            k +
            "&expires=gt." +
            Date.now(),
        )
      )[0]
    : db()
        .prepare(
          "select expires from staff_sessions where token=? and expires>?",
        )
        .get(k, Date.now());
  return row ? process.env.DH_ADMIN_EMAIL : null;
}
export async function endStaff(t) {
  if (!t) return;
  if (cloud())
    await api("dh_staff_sessions?token=eq." + fingerprint(t), "DELETE");
  else
    db()
      .prepare("delete from staff_sessions where token=?")
      .run(fingerprint(t));
}
