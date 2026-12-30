import { mailEnabled } from "./delivery.mjs";
import { notifyApproval } from "./premium.mjs";
import * as local from "./accounts.mjs";
import {
  createHash,
  randomBytes,
  randomUUID,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
export const cloud = () => process.env.DEARHER_STORAGE === "supabase";
const hash = (v) => createHash("sha256").update(v).digest("hex");
const rand = () => randomBytes(32).toString("hex");
const derive = (p, s) =>
  promisify(scrypt)(p, s, 64, { N: 32768, r: 8, p: 3, maxmem: 67108864 });
export async function api(
  path,
  method = "GET",
  body,
  prefer = "return=minimal",
) {
  const url = process.env.SUPABASE_URL,
    key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url?.startsWith("https://") || !key)
    throw Error("Supabase server configuration missing");
  const r = await fetch(url.replace(/\/$/, "") + "/rest/v1/" + path, {
    method,
    headers: {
      apikey: key,
      ...(key.startsWith("sb_secret_")
        ? {}
        : { Authorization: "Bearer " + key }),
      "Content-Type": "application/json",
      Prefer: prefer,
    },
    body: JSON.stringify(body),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok) throw Error("Database request failed " + r.status);
  const raw = await r.text();
  return raw ? JSON.parse(raw) : null;
}
export async function attempt(k) {
  if (cloud()) return api("rpc/dh_attempt", "POST", { k });
  const d = local.db();
  d.prepare("DELETE FROM attempts WHERE until<=?").run(Date.now());
  return d
    .prepare(
      "INSERT INTO attempts VALUES(?,1,?) ON CONFLICT(email) DO UPDATE SET num=num+1 RETURNING num",
    )
    .get(k, Date.now() + 900000).num;
}
export async function user(token) {
  if (!cloud()) return local.user(token);
  if (!token) return null;
  const [row] = await api(
    "dh_sessions?select=expires,dh_users(id,name,email,plan,joined,google_sub)&token=eq." +
      hash(token) +
      "&expires=gt." +
      Date.now(),
  );
  if (!row?.dh_users) return null;
  const { google_sub, ...member } = row.dh_users;
  return { ...member, expires: row.expires, googleLinked: Boolean(google_sub) };
}
export async function logout(t) {
  if (!cloud()) return local.logout(t);
  if (t) await api("dh_sessions?token=eq." + hash(t), "DELETE");
}
export async function request(t) {
  if (!cloud()) return local.request(t);
  const u = await user(t);
  if (!u) return false;
  const rows = await api(
    "dh_users?id=eq." + u.id + "&plan=eq.free&select=id",
    "PATCH",
    { plan: "pending" },
    "return=representation",
  );
  return Boolean(rows?.length);
}
export async function updateName(t, rawName) {
  if (!cloud()) return local.updateName(t, rawName);
  const u = await user(t);
  const name = String(rawName || "")
    .trim()
    .replace(/\s+/g, " ");
  if (!u || !name || name.length > 60) return null;
  await api("dh_users?id=eq." + u.id, "PATCH", { name });
  return name;
}
export async function changePassword(t, currentPassword, newPassword) {
  if (!cloud()) return local.changePassword(t, currentPassword, newPassword);
  const u = await user(t);
  if (
    !u ||
    typeof currentPassword !== "string" ||
    typeof newPassword !== "string" ||
    currentPassword.length < 1 ||
    currentPassword.length > 128 ||
    newPassword.length < 10 ||
    newPassword.length > 128
  )
    return false;
  const limitKey = hash("pw:" + u.id);
  if ((await attempt(limitKey)) > 10) return "limited";
  const [row] = await api("dh_users?select=salt,password&id=eq." + u.id);
  if (!row?.salt || !row?.password) return false;
  const currentDigest = await derive(currentPassword, row.salt);
  if (!timingSafeEqual(Buffer.from(row.password, "hex"), currentDigest))
    return false;
  const salt = rand(),
    digest = await derive(newPassword, salt);
  await api("dh_users?id=eq." + u.id, "PATCH", {
    salt,
    password: digest.toString("hex"),
  });
  await api("dh_sessions?uid=eq." + u.id + "&token=neq." + hash(t), "DELETE");
  await api("dh_attempts?email=eq." + limitKey, "DELETE");
  return true;
}
export async function auth(mode, email, password, name = "") {
  email = email.trim().toLowerCase();
  name = String(name || "").trim().replace(/\s+/g, " ");
  if (!cloud()) return local.auth(mode, email, password, name);
  if (
    !["signup", "login"].includes(mode) ||
    !/^\S+@[^\s@]+\.\S+$/.test(email) ||
    email.length > 254 ||
    password.length < 10 ||
    password.length > 128 ||
    (mode === "signup" && (!name || name.length > 60))
  )
    return null;
  const k = hash(email);
  if ((await attempt(k)) > 10) return "limited";
  const [row] = await api(
    "dh_users?select=id,salt,password&email=eq." + encodeURIComponent(email),
  );
  const salt = row?.salt || rand(),
    digest = await derive(password, salt);
  let id = row?.id;
  if (mode === "signup") {
    if (row) return null;
    id = randomUUID();
    const rows = await api(
      "dh_users?on_conflict=email&select=id",
      "POST",
      { id, email, name, password: digest.toString("hex"), salt },
      "resolution=ignore-duplicates,return=representation",
    );
    if (!rows?.length) return null;
  } else if (!row || !timingSafeEqual(Buffer.from(row.password, "hex"), digest))
    return null;
  await api("dh_attempts?email=eq." + k, "DELETE");
  const t = rand();
  await api("dh_sessions", "POST", {
    uid: id,
    token: hash(t),
    expires: Date.now() + 604800000,
  });
  return t;
}
export async function recoveryCode(email) {
  if (!cloud()) return local.recoveryCode(email);
  const [row] = await api(
    "dh_users?select=id&email=eq." +
      encodeURIComponent(email.trim().toLowerCase()),
  );
  if (!row) throw Error("Unknown reader");
  const code = rand();
  await api(
    "dh_recovery",
    "POST",
    { uid: row.id, digest: hash(code), expires: Date.now() + 900000 },
    "resolution=merge-duplicates",
  );
  return code;
}
export async function resetPassword(code, password) {
  if (!cloud()) return local.resetPassword(code, password);
  if (password.length < 10 || password.length > 128) return false;
  const salt = rand();
  return api("rpc/dh_reset", "POST", {
    code_hash: hash(code.trim()),
    new_salt: salt,
    new_hash: (await derive(password, salt)).toString("hex"),
  });
}
export async function memberByEmail(raw) {
  const email = String(raw || "")
    .trim()
    .toLowerCase();
  if (!/^\S+@[^\s@]+\.\S+$/.test(email) || email.length > 254) return null;
  if (!cloud())
    return (
      local
        .db()
        .prepare("SELECT id,email,name,plan,joined FROM users WHERE email=?")
        .get(email) || null
    );
  const [row] = await api(
    "dh_users?select=id,email,name,plan,joined&email=eq." +
      encodeURIComponent(email),
  );
  return row || null;
}
async function noteEvent(actor, member, action) {
  if (cloud())
    return api("dh_events", "POST", {
      actor,
      member,
      action,
      at: Date.now(),
    });
  local
    .db()
    .prepare("INSERT INTO events VALUES(?,?,?,?)")
    .run(actor, member, action, Date.now());
}
export async function onboardReader({ email, name, plan, actor }) {
  email = String(email || "")
    .trim()
    .toLowerCase();
  name = String(name || "")
    .trim()
    .replace(/\s+/g, " ");
  actor = String(actor || "").trim();
  if (
    !["free", "premium"].includes(plan) ||
    !actor ||
    !/^\S+@[^\s@]+\.\S+$/.test(email) ||
    email.length > 254 ||
    !name ||
    name.length > 80
  )
    return { error: "Check the buyer name, email and e-book access." };
  const existing = await memberByEmail(email);
  if (!existing) {
    const id = randomUUID(),
      salt = rand(),
      password = randomBytes(64),
      joined = Date.now();
    if (cloud())
      await api("dh_users", "POST", {
        id,
        email,
        name,
        salt,
        password: password.toString("hex"),
        joined,
        plan,
      });
    else
      local
        .db()
        .prepare(
          "INSERT INTO users(id,email,name,salt,password,joined,plan) VALUES(?,?,?,?,?,?,?)",
        )
        .run(id, email, name, salt, password, joined, plan);
    await noteEvent(
      actor,
      id,
      plan === "premium"
        ? "Onboarded print buyer with Premium e-book"
        : "Onboarded print buyer with Free e-book",
    );
    return { id, email, name, plan, created: true, upgraded: false };
  }
  let nextPlan = existing.plan,
    upgraded = false;
  if (plan === "premium" && existing.plan !== "premium") {
    if (cloud())
      await api("dh_users?id=eq." + existing.id, "PATCH", { plan: "premium" });
    else
      local
        .db()
        .prepare("UPDATE users SET plan='premium' WHERE id=?")
        .run(existing.id);
    nextPlan = "premium";
    upgraded = true;
    await noteEvent(actor, existing.id, "Granted Premium e-book from print");
  } else
    await noteEvent(actor, existing.id, "Linked print buyer to existing e-book");
  return {
    id: existing.id,
    email: existing.email,
    name: existing.name,
    plan: nextPlan,
    created: false,
    upgraded,
  };
}
export async function overview() {
  if (!cloud())
    return {
      members: local
        .db()
        .prepare(
          "SELECT id,email,name,plan,joined FROM users ORDER BY joined DESC,rowid DESC",
        )
        .all(),
      events: local
        .db()
        .prepare("SELECT * FROM events ORDER BY at DESC LIMIT 100")
        .all(),
    };
  const members = [];
  for (;;) {
    const rows = await api(
      "dh_users?select=id,email,name,plan,joined&order=joined.desc.nullslast,id&limit=500&offset=" +
        members.length,
    );
    if (!rows.length) break;
    members.push(...rows);
  }
  return {
    members,
    events: await api(
      "dh_events?select=actor,member,action,at&order=at.desc&limit=100",
    ),
  };
}
export async function review(id, decision, staff) {
  const changed = await applyReview(id, decision, staff);
  if (changed !== true || decision !== "premium" || !mailEnabled()) return changed;

  // Read the recipient from the approved record, never from the submitted form.
  // An email failure must not undo a committed membership decision.
  try {
    const member = cloud()
      ? (await api("dh_users?select=email,name&id=eq." + encodeURIComponent(id) + "&plan=eq.premium&limit=1"))[0]
      : local.db().prepare("SELECT email,name FROM users WHERE id=? AND plan='premium'").get(id);
    if (!(await notifyApproval(id, member)))
      console.error("Premium approved but notification was not accepted");
  } catch {
    console.error("Premium approved but notification could not be completed");
  }
  return true;
}

async function applyReview(id, decision, staff) {
  if (!["free", "premium"].includes(decision)) return false;
  if (cloud())
    return api("rpc/dh_review", "POST", { member_id: id, decision, staff });
  const d = local.db();
  d.exec("BEGIN IMMEDIATE");
  try {
    const changed = d
      .prepare("UPDATE users SET plan=? WHERE id=? AND plan='pending'")
      .run(decision, id).changes;
    if (changed)
      d.prepare("INSERT INTO events VALUES(?,?,?,?)").run(
        staff,
        id,
        decision === "premium" ? "Approved" : "Declined",
        Date.now(),
      );
    d.exec("COMMIT");
    return !!changed;
  } catch (e) {
    d.exec("ROLLBACK");
    throw e;
  }
}
export async function googleReader({ sub, email, name }, member = null) {
  const remote = cloud(),
    db = remote ? null : local.db();
  async function find(field, value) {
    if (remote)
      return (
        await api(
          "dh_users?select=id,google_sub&" +
            field +
            "=eq." +
            encodeURIComponent(value),
        )
      )[0];
    return db
      .prepare("SELECT id,google_sub FROM users WHERE " + field + "=?")
      .get(value);
  }
  let row = await find("google_sub", sub);
  if (member) {
    if (member.email !== email || (row && row.id !== member.id)) return null;
    if (!row) {
      if (remote) {
        const result = await api(
          "dh_users?id=eq." + member.id + "&google_sub=is.null",
          "PATCH",
          { google_sub: sub },
          "return=representation",
        );
        if (!result.length) return null;
      } else if (
        !db
          .prepare(
            "UPDATE users SET google_sub=? WHERE id=? AND google_sub IS NULL",
          )
          .run(sub, member.id).changes
      )
        return null;
    }
    return { linked: true };
  }
  const created = !row;
  if (!row) {
    if (await find("email", email)) return null;
    // A random digest cannot be used as a password. Readers can set one via recovery.
    const id = randomUUID(),
      salt = rand(),
      password = randomBytes(64),
      joined = Date.now();
    if (remote)
      await api("dh_users", "POST", {
        id,
        email,
        name,
        salt,
        password: password.toString("hex"),
        joined,
        google_sub: sub,
        plan: "free",
      });
    else
      db.prepare(
        "INSERT INTO users(id,email,name,salt,password,joined,google_sub) VALUES(?,?,?,?,?,?,?)",
      ).run(id, email, name, salt, password, joined, sub);
    row = { id };
  }
  const token = rand(),
    expires = Date.now() + 604800000;
  if (remote)
    await api("dh_sessions", "POST", {
      token: hash(token),
      uid: row.id,
      expires,
    });
  else
    db.prepare("INSERT INTO sessions(token,uid,expires) VALUES(?,?,?)").run(
      hash(token),
      row.id,
      expires,
    );
  return { token, created };
}
