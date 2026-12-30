import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { trialOpen } from "./trial.mjs";
import {
  randomBytes,
  randomUUID,
  createHash,
  timingSafeEqual,
  scrypt,
} from "node:crypto";
import { promisify } from "node:util";
const derive = promisify(scrypt);
const hash = (s) => createHash("sha256").update(s).digest("hex");
let connection;
export function db() {
  if (connection) return connection;
  mkdirSync(".dearher", { recursive: true });
  const d = new DatabaseSync(process.env.DEARHER_DB || ".dearher/users.sqlite");
  d.exec(`PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT UNIQUE,name TEXT,salt TEXT,password BLOB,plan TEXT DEFAULT 'free');
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid TEXT,expires INTEGER);
 CREATE TABLE IF NOT EXISTS attempts(email TEXT PRIMARY KEY,num INTEGER,until INTEGER);`);
  if (
    !d
      .prepare("PRAGMA table_info(users)")
      .all()
      .some((c) => c.name === "joined")
  )
    d.exec("ALTER TABLE users ADD COLUMN joined INTEGER");
  d.exec(
    "CREATE TABLE IF NOT EXISTS events(actor TEXT,member TEXT,action TEXT,at INTEGER); CREATE TABLE IF NOT EXISTS staff_sessions(token TEXT PRIMARY KEY,expires INTEGER)",
  );
  if (
    !d
      .prepare("PRAGMA table_info(users)")
      .all()
      .some((c) => c.name === "google_sub")
  )
    d.exec("ALTER TABLE users ADD COLUMN google_sub TEXT");
  d.exec(
    "CREATE UNIQUE INDEX IF NOT EXISTS google_subject ON users(google_sub)",
  );
  connection = d;
  return d;
}
export function user(token) {
  if (!token) return null;
  const row = db()
    .prepare(
      "SELECT id,name,email,plan,joined,expires,google_sub FROM users JOIN sessions ON uid=id WHERE token=? AND expires>?",
    )
    .get(hash(token), Date.now());
  if (!row) return null;
  const { google_sub, ...member } = row;
  return { ...member, googleLinked: Boolean(google_sub) };
}
export function logout(token) {
  if (token)
    db().prepare("DELETE FROM sessions WHERE token=?").run(hash(token));
}
export function request(token) {
  const u = user(token);
  if (!u) return false;
  return (
    db()
      .prepare("UPDATE users SET plan='pending' WHERE id=? AND plan='free'")
      .run(u.id).changes > 0
  );
}
export function updateName(token, rawName) {
  const u = user(token);
  const name = String(rawName || "")
    .trim()
    .replace(/\s+/g, " ");
  if (!u || !name || name.length > 60) return null;
  db().prepare("UPDATE users SET name=? WHERE id=?").run(name, u.id);
  return name;
}
export async function changePassword(token, currentPassword, newPassword) {
  const u = user(token);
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
  const d = db(),
    now = Date.now(),
    limitKey = hash("pw:" + u.id);
  d.prepare("DELETE FROM attempts WHERE until<=?").run(now);
  const limit = d
    .prepare(
      "INSERT INTO attempts VALUES(?,1,?) ON CONFLICT(email) DO UPDATE SET num=num+1 RETURNING num",
    )
    .get(limitKey, now + 900000);
  if (limit.num > 10) return "limited";
  const row = d
    .prepare("SELECT salt,password FROM users WHERE id=?")
    .get(u.id);
  if (!row?.salt || !row?.password) return false;
  const currentDigest = await derive(currentPassword, row.salt, 64, {
    N: 32768,
    r: 8,
    p: 3,
    maxmem: 67108864,
  });
  if (!timingSafeEqual(row.password, currentDigest)) return false;
  const salt = randomBytes(16).toString("hex");
  const digest = await derive(newPassword, salt, 64, {
    N: 32768,
    r: 8,
    p: 3,
    maxmem: 67108864,
  });
  d.exec("BEGIN IMMEDIATE");
  try {
    d.prepare("UPDATE users SET salt=?,password=? WHERE id=?").run(
      salt,
      digest,
      u.id,
    );
    d.prepare("DELETE FROM sessions WHERE uid=? AND token!=?").run(
      u.id,
      hash(token),
    );
    d.prepare("DELETE FROM attempts WHERE email=?").run(limitKey);
    d.exec("COMMIT");
    return true;
  } catch (e) {
    d.exec("ROLLBACK");
    throw e;
  }
}
export async function auth(mode, email, password, name = "") {
  email = email.trim().toLowerCase();
  name = name.trim();
  if (
    !["signup", "login"].includes(mode) ||
    !/^\S+@[^\s@]+\.\S+$/.test(email) ||
    email.length > 254 ||
    password.length < 10 ||
    password.length > 128 ||
    (mode === "signup" && (!name || name.length > 60))
  )
    return null;
  const d = db(),
    now = Date.now();
  d.prepare("DELETE FROM attempts WHERE until<=?").run(now);
  d.prepare("DELETE FROM sessions WHERE expires<=?").run(now);
  const limit = d
    .prepare(
      "INSERT INTO attempts VALUES(?,1,?) ON CONFLICT(email) DO UPDATE SET num=num+1 RETURNING num",
    )
    .get(hash(email), now + 900000);
  if (limit.num > 10) return "limited";
  let row = d.prepare("SELECT * FROM users WHERE email=?").get(email);
  const salt = row?.salt || randomBytes(16).toString("hex");
  const digest = await derive(password, salt, 64, {
    N: 32768,
    r: 8,
    p: 3,
    maxmem: 67108864,
  });
  let id = row?.id;
  if (mode === "signup") {
    id = randomUUID();
    if (
      !d
        .prepare(
          "INSERT OR IGNORE INTO users(id,email,name,salt,password,joined) VALUES(?,?,?,?,?,?)",
        )
        .run(id, email, name, salt, digest, now).changes
    )
      return null;
  } else if (!row || !timingSafeEqual(row.password, digest)) return null;
  d.prepare("DELETE FROM attempts WHERE email=?").run(hash(email));
  const token = randomBytes(32).toString("hex");
  d.prepare("INSERT INTO sessions VALUES(?,?,?)").run(
    hash(token),
    id,
    now + 604800000,
  );
  return token;
}
export function edition(book, plan, joined) {
  if (plan === "premium") return book;
  if (plan === "expired" || !trialOpen(joined))
    return book.map((page) => [page[0]]);
  return book.map((page, i) =>
    i <= 6 || (i >= 12 && i <= 15) || i === 68 ? page : [page[0]],
  );
}

function recoveryTable() {
  const d = db();
  d.exec(
    "CREATE TABLE IF NOT EXISTS recovery(uid TEXT PRIMARY KEY,digest TEXT UNIQUE,expires INTEGER)",
  );
  return d;
}
export function recoveryCode(email) {
  const d = recoveryTable(),
    row = d
      .prepare("SELECT id FROM users WHERE email=?")
      .get(email.trim().toLowerCase());
  if (!row) throw Error("Unknown member");
  const code = randomBytes(24).toString("base64url");
  d.prepare("INSERT OR REPLACE INTO recovery VALUES(?,?,?)").run(
    row.id,
    hash(code),
    Date.now() + 900000,
  );
  return code;
}
export async function resetPassword(code, password) {
  if (password.length < 10 || password.length > 128) return false;
  const d = recoveryTable(),
    token = hash(code.trim());
  if (
    !d
      .prepare("SELECT uid FROM recovery WHERE digest=? AND expires>?")
      .get(token, Date.now())
  )
    return false;
  const salt = randomBytes(16).toString("hex");
  const digest = await derive(password, salt, 64, {
    N: 32768,
    r: 8,
    p: 3,
    maxmem: 67108864,
  });
  d.exec("BEGIN IMMEDIATE");
  try {
    const row = d
      .prepare(
        "DELETE FROM recovery WHERE digest=? AND expires>? RETURNING uid",
      )
      .get(token, Date.now());
    if (row) {
      d.prepare("UPDATE users SET salt=?,password=? WHERE id=?").run(
        salt,
        digest,
        row.uid,
      );
      d.prepare("DELETE FROM sessions WHERE uid=?").run(row.uid);
    }
    d.exec("COMMIT");
    return !!row;
  } catch (e) {
    d.exec("ROLLBACK");
    throw e;
  }
}
