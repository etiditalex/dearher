import test from "node:test";
import assert from "node:assert/strict";
import {
  readerEmail,
  printOrderEmail,
  upgradeRequestEmail,
  supportRequestEmail,
  onboardEmail,
  mailEnabled,
} from "../app/mail.mjs";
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
  assert.match(calls[0].body.html, /7-day free trial/);
  assert.match(calls[0].body.text, /marked paid/);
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
test("Physical copy orders email both customer and admin via Resend with escaped details", async (t) => {
  const originalAdmin = process.env.DH_ADMIN_EMAIL;
  const originalOrders = process.env.DH_ORDERS_EMAIL;
  delete process.env.DH_ORDERS_EMAIL;
  process.env.RESEND_API_KEY = "test-only";
  process.env.DH_ADMIN_EMAIL = "owner@dearher.africa";
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push({ url, ...options, body: JSON.parse(options.body) });
    return Response.json({ id: "order-mail" });
  });
  try {
    const sample = {
      ref: "DH-1234567890",
      name: "Amina <Test>",
      email: "Customer@Example.org",
      phone: "+254712345678",
      town: "Nairobi",
      qty: 2,
      cover: "Amina, Grace & Joy",
      subtotal: 6000,
    };
    assert.deepEqual(await printOrderEmail(sample), {
      customer: true,
      admin: true,
    });
    assert.equal(calls.length, 2);
    const customerCall = calls.find((c) => c.body.to[0] === "customer@example.org");
    const adminCall = calls.find((c) => c.body.to[0] === "owner@dearher.africa");
    assert.ok(customerCall && adminCall);
    assert.equal(customerCall.body.reply_to, "owner@dearher.africa");
    assert.equal(adminCall.body.reply_to, "customer@example.org");
    assert.match(customerCall.body.subject, /DH-1234567890/);
    assert.match(adminCall.body.subject, /DH-1234567890/);
    assert.ok(customerCall.body.html.includes("Amina &lt;Test&gt;"));
    assert.ok(!customerCall.body.html.includes("Amina <Test>"));
    assert.ok(adminCall.body.html.includes("https://dearher.africa/admin?inbox=1"));
    assert.notEqual(
      customerCall.headers["Idempotency-Key"],
      adminCall.headers["Idempotency-Key"],
    );
    delete process.env.DH_ADMIN_EMAIL;
    assert.deepEqual(await printOrderEmail(sample), {
      customer: true,
      admin: false,
    });
  } finally {
    if (originalAdmin === undefined) delete process.env.DH_ADMIN_EMAIL;
    else process.env.DH_ADMIN_EMAIL = originalAdmin;
    if (originalOrders === undefined) delete process.env.DH_ORDERS_EMAIL;
    else process.env.DH_ORDERS_EMAIL = originalOrders;
  }
});
test("Upgrade and support requests notify admin and reader with escaped content", async (t) => {
  const originalAdmin = process.env.DH_ADMIN_EMAIL;
  const originalOrders = process.env.DH_ORDERS_EMAIL;
  delete process.env.DH_ORDERS_EMAIL;
  process.env.RESEND_API_KEY = "test-only";
  process.env.DH_ADMIN_EMAIL = "owner@dearher.africa";
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push({ url, ...options, body: JSON.parse(options.body) });
    return Response.json({ id: "notify-mail" });
  });
  try {
    const up = await upgradeRequestEmail({
      id: "user-1",
      name: "Grace <Reader>",
      email: "Grace@Example.org",
    });
    assert.deepEqual(up, { customer: true, admin: true });
    const sup = await supportRequestEmail({
      ref: "DH-ABC1234567",
      email: "Grace@Example.org",
      message: "Need help with <backup>",
    });
    assert.equal(sup, true);
    assert.equal(calls.length, 3);
    assert.ok(calls[0].body.html.includes("Grace &lt;Reader&gt;"));
    assert.equal(calls[1].body.to[0], "owner@dearher.africa");
    assert.equal(calls[2].body.reply_to, "grace@example.org");
    assert.ok(calls[2].body.html.includes("Need help with &lt;backup&gt;"));
    assert.equal(
      await onboardEmail({
        email: "Buyer@Example.org",
        name: "Amina <Print>",
        code: "setup-code-1",
        plan: "free",
        created: true,
      }),
      true,
    );
    const invite = calls.at(-1);
    assert.deepEqual(invite.body.to, ["buyer@example.org"]);
    assert.match(invite.body.subject, /Set up your Dear Her e-book/);
    assert.ok(invite.body.html.includes("Amina &lt;Print&gt;"));
    assert.ok(invite.body.html.includes("setup-code-1"));
    assert.ok(invite.body.text.includes("https://dearher.africa/?reset=1"));
  } finally {
    if (originalAdmin === undefined) delete process.env.DH_ADMIN_EMAIL;
    else process.env.DH_ADMIN_EMAIL = originalAdmin;
    if (originalOrders === undefined) delete process.env.DH_ORDERS_EMAIL;
    else process.env.DH_ORDERS_EMAIL = originalOrders;
  }
});
