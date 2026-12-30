import test from "node:test";
import assert from "node:assert/strict";
import { auth, request, review, user } from "../app/storage.mjs";
process.env.DEARHER_DB = ":memory:";
process.env.DEARHER_STORAGE = "local";
process.env.RESEND_API_KEY = "mock";
test("Only a newly approved reader receives Premium email", async t => {
  const send = t.mock.method(globalThis, "fetch", async () => ({ ok: true }));
  const token = await auth("signup", "reader@example.org", "reader-secret", "A & B");
  const { id } = await user(token);
  await request(token);
  assert.equal(await review(id,"free","staff"),true);
  assert.equal(send.mock.callCount(),0);
  await request(token);
  assert.equal(await review(id,"premium","staff"),true);
  assert.equal(await review(id,"premium","staff"),false);
  assert.equal(send.mock.callCount(),1);
  const payload = JSON.parse(send.mock.calls[0].arguments[1].body);
  assert.deepEqual(payload.to,["reader@example.org"]);
  assert.match(payload.html,/A &amp; B/);
  assert.match(payload.text,/https:\/\/dearher\.africa\//);
});
test("Cloud approval retries safely and keeps the decision on mail failure",async t=>{
  process.env.DEARHER_STORAGE="supabase";
  process.env.SUPABASE_URL="https://db.example.org";
  process.env.SUPABASE_SERVICE_ROLE_KEY="mock";
  const keys=[];
  t.mock.method(globalThis,"fetch",async(url,init)=>{
    if(url.startsWith("https://api.resend.com/")){
      keys.push(init.headers["Idempotency-Key"]);
      return {ok:false,status:503};
    }
    return {ok:true,text:async()=>url.endsWith("dh_review")?"true":JSON.stringify([{email:"qa@example.org"}])};
  });
  assert.equal(await review("123","premium","staff"),true);
  assert.equal(keys.length,2);
  assert.ok(keys[0]);
  assert.equal(keys[0],keys[1]);
});
