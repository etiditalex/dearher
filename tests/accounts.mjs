import test from "node:test";
import assert from "node:assert/strict";
import {
  auth,
  user,
  logout,
  request,
  updateName,
  changePassword,
  db,
  edition,
} from "../app/accounts.mjs";
import { paidCopy, readerPlan, trialOpen } from "../app/trial.mjs";
import book from "../app/book.json" with { type: "json" };
process.env.DEARHER_DB = ":memory:";
test("Register, reject duplicate and wrong login, request, approve, revoke session", async () => {
  const email = "reader@example.org",
    pw = "examplePass123";
  const t = await auth("signup", email, pw, "Reader");
  assert.equal(user(t).plan, "free");
  assert.ok(user(t).joined);
  assert.equal(await auth("signup", email, pw, "Reader"), null);
  assert.equal(await auth("login", email, pw + "x"), null);
  request(t);
  assert.equal(user(t).plan, "pending");
  assert.equal(edition(book, user(t).plan, user(t).joined)[16].length, 1);
  db().prepare("UPDATE users SET plan='premium' WHERE email=?").run(email);
  request(t);
  assert.equal(user(t).plan, "premium");
  assert.deepEqual(edition(book, user(t).plan, user(t).joined), book);
  logout(t);
  assert.equal(user(t), null);
  assert.equal(user(await auth("login", email, pw)).plan, "premium");
});
test('Recovery codes are single-use and revoke sessions',async()=>{
 const {resetPassword,recoveryCode}=await import('../app/accounts.mjs')
 const email='reset@example.org'
 const session=await auth('signup',email,'initial-test-pass','Test')
 const code=recoveryCode(email)
 assert.equal(await resetPassword('wrong','second-test-pass'),false)
 assert.equal(await resetPassword(code,'second-test-pass'),true)
 assert.equal(user(session),null)
 assert.equal(await resetPassword(code,'third-test-pass'),false)
 assert.equal(await auth('login',email,'initial-test-pass'),null)
 assert.ok(user(await auth('login',email,'second-test-pass')))
})
test("Profile name updates, password changes revoke other sessions, and googleLinked hides raw sub", async () => {
  const email = "profile@example.org";
  const s1 = await auth("signup", email, "first-secret-pass", "Esther");
  const s2 = await auth("login", email, "first-secret-pass");
  const member = user(s1);
  assert.equal(member.name, "Esther");
  assert.equal(member.googleLinked, false);
  assert.equal("google_sub" in member, false);
  assert.equal(request(s1), true);
  assert.equal(request(s1), false);
  assert.equal(updateName(s1, "  Amina   Grace  "), "Amina Grace");
  assert.equal(updateName(s1, "   "), null);
  assert.equal(user(s1).name, "Amina Grace");
  assert.equal(await changePassword(s1, "wrong-password", "brand-new-secret"), false);
  assert.equal(await changePassword(s1, "first-secret-pass", "short"), false);
  assert.equal(await changePassword(s1, "first-secret-pass", "brand-new-secret"), true);
  assert.ok(user(s1));
  assert.equal(user(s2), null);
  assert.equal(await auth("login", email, "first-secret-pass"), null);
  assert.ok(user(await auth("login", email, "brand-new-secret")));
});
test("Free trial lasts 7 days and print stays closed until Premium is paid", () => {
  const now = Date.now();
  assert.equal(trialOpen(now), true);
  assert.equal(trialOpen(now - 6 * 86400000, now), true);
  assert.equal(trialOpen(now - 8 * 86400000, now), false);
  assert.equal(paidCopy("free"), false);
  assert.equal(paidCopy("pending"), false);
  assert.equal(paidCopy("premium"), true);
  assert.equal(readerPlan({ plan: "free", joined: now }), "free");
  assert.equal(
    readerPlan({ plan: "pending", joined: now - 8 * 86400000 }),
    "expired",
  );
  assert.equal(
    readerPlan({ plan: "premium", joined: now - 8 * 86400000 }),
    "premium",
  );
  const expired = edition(book, "free", now - 8 * 86400000);
  assert.equal(expired[0].length, 1);
  assert.equal(expired[12].length, 1);
  assert.equal(expired[16].length, 1);
  assert.ok(edition(book, "free", now)[12].length > 1);
  assert.deepEqual(edition(book, "premium", now - 8 * 86400000), book);
});
