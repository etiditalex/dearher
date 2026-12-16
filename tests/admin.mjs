import test from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { auth, request, user, overview, review } from "../app/storage.mjs";
import { staffLogin, staff, endStaff } from "../app/admin/staff.mjs";
process.env.DEARHER_DB = ":memory:";
process.env.DEARHER_STORAGE = "local";
test("Separate staff access, requests, audit and sign-out", async () => {
  const password = randomBytes(24).toString("hex"),
    email = "staff@example.org";
  process.env.DH_ADMIN_EMAIL = email;
  process.env.DH_ADMIN_HASH = createHash("sha256")
    .update(password)
    .digest("hex");
  const reader = await auth("signup", email, "reader-secret", "Reader");
  assert.equal(await staff(reader), null);
  assert.equal(await staffLogin(email, "reader-secret"), null);
  const token = await staffLogin(email, password);
  assert.equal(await staff(token), email);
  assert.equal(await user(token), null);
  await request(reader);
  const { members } = await overview();
  assert.equal(members.length, 1);
  assert.equal(members[0].plan, "pending");
  assert.ok(!("password" in members[0]));
  assert.equal(await review(members[0].id, "free", email), true);
  assert.equal((await user(reader)).plan, "free");
  await request(reader);
  assert.equal(await review(members[0].id, "premium", email), true);
  assert.equal(await review(members[0].id, "free", email), false);
  assert.equal((await user(reader)).plan, "premium");
  assert.equal((await overview()).events.length, 2);
  await endStaff(token);
  assert.equal(await staff(token), null);
});
