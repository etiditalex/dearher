import test from "node:test";
import assert from "node:assert/strict";
import {
  auth,
  memberByEmail,
  onboardReader,
  overview,
  recoveryCode,
  resetPassword,
  user,
} from "../app/storage.mjs";

process.env.DEARHER_DB = ":memory:";
process.env.DEARHER_STORAGE = "local";

test("Print buyers can be onboarded onto the e-book for reminders", async () => {
  assert.equal(
    (await onboardReader({ email: "bad", name: "Amina", plan: "free", actor: "staff" }))
      .error,
    "Check the buyer name, email and e-book access.",
  );
  const created = await onboardReader({
    email: "Print.Buyer@Example.org",
    name: "Amina Print",
    plan: "free",
    actor: "staff@example.org",
  });
  assert.equal(created.created, true);
  assert.equal(created.plan, "free");
  const member = await memberByEmail("print.buyer@example.org");
  assert.equal(member.email, "print.buyer@example.org");
  assert.equal(member.plan, "free");
  const code = await recoveryCode(member.email);
  assert.equal(await resetPassword(code, "PrintBuyer123"), true);
  const token = await auth(
    "login",
    "print.buyer@example.org",
    "PrintBuyer123",
  );
  assert.equal((await user(token)).plan, "free");

  const linked = await onboardReader({
    email: "print.buyer@example.org",
    name: "Amina Print",
    plan: "free",
    actor: "staff@example.org",
  });
  assert.equal(linked.created, false);
  assert.equal(linked.upgraded, false);
  assert.equal(linked.plan, "free");

  const upgraded = await onboardReader({
    email: "print.buyer@example.org",
    name: "Amina Print",
    plan: "premium",
    actor: "staff@example.org",
  });
  assert.equal(upgraded.upgraded, true);
  assert.equal((await memberByEmail("print.buyer@example.org")).plan, "premium");
  const again = await onboardReader({
    email: "print.buyer@example.org",
    name: "Amina Print",
    plan: "free",
    actor: "staff@example.org",
  });
  assert.equal(again.plan, "premium");
  const events = (await overview()).events.map((e) => e.action);
  assert.ok(events.includes("Onboarded print buyer with Free e-book"));
  assert.ok(events.includes("Granted Premium e-book from print"));
});
