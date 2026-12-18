import test from "node:test";
import assert from "node:assert/strict";
import { readerEmail, mailEnabled } from "../app/mail.mjs";
import { auth, resetPassword, user } from "../app/storage.mjs";
process.env.DEARHER_DB = ":memory:";
process.env.DEARHER_STORAGE = "local";
delete process.env.RESEND_API_KEY;
delete process.env.RESEND_FROM_EMAIL;

test("Resend welcome and recovery use a single recipient and expiring reader codes", async (t) => {
  const email = "reader@example.org";
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push({ url, ...options, body: JSON.parse(options.body) });
    return Response.json({ id: "test" });
  });
  assert.equal(mailEnabled(), false);
  assert.equal(await readerEmail("welcome", email), false);
  process.env.RESEND_API_KEY = "test-only";
  const token = await auth("signup", email, "Example12345", "Reader");
  assert.equal(await readerEmail("welcome", email), true);
  assert.equal(await readerEmail("welcome", email), false);
  assert.equal(await readerEmail("recovery", "unknown@example.org"), false);
  assert.equal(await readerEmail("recovery", "a@b.org,b@b.org"), false);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://api.resend.com/emails");
  assert.equal(calls[0].headers.Authorization, "Bearer test-only");
  assert.equal(calls[0].body.from, "Dear Her <hello@dearher.africa>");
  assert.deepEqual(calls[0].body.to, [email]);
  assert.match(calls[0].body.html, /Open my planner/);
  for (let i = 0; i < 3; i++) assert.ok(await readerEmail("recovery", email));
  assert.equal(await readerEmail("recovery", email), false);
  assert.equal(calls.length, 4);
  const code = calls.at(-1).body.text.split("\n\n")[2];
  assert.ok(calls.at(-1).body.html.includes(code));
  assert.ok(!calls.at(-1).body.html.includes("code="));
  assert.ok(await resetPassword(code, "NewPassword123"));
  assert.equal(await user(token), null);
  assert.ok(!(await resetPassword(code, "AnotherPassword123")));
});
test("Provider rejection returns false without exposing the code", async (t) => {
  process.env.RESEND_API_KEY = "test-only";
  t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 403 }),
  );
  const logs = t.mock.method(console, "error", () => {});
  assert.equal(await readerEmail("welcome", "second@example.org"), false);
  assert.deepEqual(logs.mock.calls[0].arguments, [
    "Resend rejected",
    "welcome",
    403,
  ]);
});
