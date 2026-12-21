import { staffGoogleLogin, staff, endStaff } from "../app/admin/staff.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { verifyGoogle } from "../app/google.mjs";
import { googleReader, auth, user } from "../app/storage.mjs";
import { db } from "../app/accounts.mjs";
process.env.DEARHER_STORAGE = "local";
process.env.DEARHER_DB = ":memory:";
const id = { sub: "123", email: "reader@example.org", name: "Reader" };
test("Verify Google signatures, issuer, audience, nonce and validity", async (t) => {
  const { publicKey, privateKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
  });
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      keys: [{ ...publicKey.export({ format: "jwk" }), kid: "test" }],
    }),
  );
  const now = Math.floor(Date.now() / 1000);
  function issue(changes = {}) {
    const body = [
      { kid: "test", alg: "RS256" },
      {
        ...id,
        iss: "https://accounts.google.com",
        aud: "client",
        iat: now,
        exp: now + 3600,
        nonce: "nonce",
        email_verified: true,
        ...changes,
      },
    ]
      .map((v) => Buffer.from(JSON.stringify(v)).toString("base64url"))
      .join(".");
    return (
      body +
      "." +
      sign("RSA-SHA256", Buffer.from(body), privateKey).toString("base64url")
    );
  }
  const check = (token) => verifyGoogle(token, "client", "nonce");
  assert.deepEqual(await check(issue()), id);
  for (const bad of [
    { aud: "other" },
    { iss: "bad" },
    { exp: now - 1 },
    { nonce: "wrong" },
    { email_verified: false },
  ])
    assert.equal(await check(issue(bad)), null);
  assert.equal(await check(issue() + "x"), null);
  process.env.GOOGLE_CLIENT_ID = "client";
  process.env.DH_ADMIN_HASH = "a".repeat(64);
  process.env.DH_ADMIN_EMAIL = id.email;
  assert.equal(await staffGoogleLogin(issue(), "nonce"), null);
  process.env.DH_ADMIN_EMAIL = "admin@gmail.com";
  const admin = { email: "Admin@gmail.com" };
  for (const changes of [
    { email: "reader@gmail.com" },
    { ...admin, email_verified: false },
    { ...admin, nonce: "reader-nonce" },
    { ...admin, aud: "wrong-client" },
  ]) assert.equal(await staffGoogleLogin(issue(changes), "nonce"), null);
  const token = await staffGoogleLogin(issue(admin), "nonce");
  assert.equal(await staff(token), "admin@gmail.com");
  assert.equal(await user(token), null);
  await endStaff(token);
  assert.equal(await staff(token), null);
});
test("Google sessions retain the original reader and plan", async () => {
  const first = await googleReader(id);
  assert.ok(first.created);
  const reader = await user(first.token);
  assert.equal(reader.plan, "free");
  db().prepare("UPDATE users SET plan='premium' WHERE id=?").run(reader.id);
  const next = await googleReader(id);
  assert.notEqual(next.token, first.token);
  assert.equal((await user(next.token)).id, reader.id);
  assert.equal((await user(next.token)).plan, "premium");
});
test("An email match alone cannot connect an existing account", async () => {
  const other = { ...id, sub: "456", email: "second@example.org" };
  const member = await user(
    await auth("signup", other.email, "examplePass123", "Reader"),
  );
  assert.equal(await googleReader(other), null);
  assert.equal(await googleReader(id, member), null);
  assert.ok((await googleReader(other, member)).linked);
  assert.equal((await user((await googleReader(other)).token)).id, member.id);
});
