import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {googleEvent,emailWindow} from "../app/reminder-time.mjs";
import {processReminder} from "../app/reminder-mail.mjs";
import {auth,user,logout} from "../app/storage.mjs";

process.env.RESEND_API_KEY="fake-test-key";
process.env.RESEND_FROM_EMAIL="reminders@example.org";
process.env.DEARHER_STORAGE="local";
process.env.DEARHER_DB=":memory:";

test("Google event uses local card month even across UTC midnight",()=>{
  const url=new URL(googleEvent("card", Date.parse("2027-02-01T00:05:00+03:00"),"Africa/Nairobi"));
  assert.equal(url.origin,"https://calendar.google.com");
  assert.equal(url.searchParams.get("dates"),"20270131T210500Z/20270131T212000Z");
  assert.equal(url.searchParams.get("details"),"https://dearher.africa/cards?month=2");
  assert.equal(url.searchParams.get("stz"),"Africa/Nairobi");
});
test("Schedule, retry, isolate and cancel reminders without sending real emails",async t=>{
  const calls=[], id=randomUUID();
  t.mock.method(globalThis,"fetch",async (url,opts)=>{
    calls.push({url,...opts});
    return Response.json({id});
  });
  const token=await auth("signup","reader@example.org","valid-password","Reader");
  const other=await auth("signup","other@example.org","valid-password","Other");
  const readerId=(await user(token)).id;
  const time=Date.now()+3600000;
  const request={action:"schedule",requestId:randomUUID(),readerId,time,lead:15,zone:"Africa/Nairobi",topic:"card",to:"untrusted@example.org"};
  for(const invalid of [{lead:60},{topic:"toString"},{zone:"BadZone"},{time:Date.now()+emailWindow+86400000},{time:NaN},{action:"unknown"}]){
    assert.ok((await processReminder(token,{...request,...invalid})).error);
  }
  assert.ok((await processReminder(other,request)).error);
  assert.equal(calls.length,0);
  const result=await processReminder(token,request);
  assert.equal(result.id,id);
  const payload=JSON.parse(calls[0].body);
  assert.deepEqual(payload.to,["reader@example.org"]);
  assert.equal(payload.scheduled_at,new Date(time-900000).toISOString());
  assert.ok(payload.html.includes("dearher.africa/cards?month="));
  await processReminder(token,request);
  assert.equal(calls[0].headers["Idempotency-Key"],calls[1].headers["Idempotency-Key"]);
  const cancel={...result,action:"cancel",readerId};
  assert.ok((await processReminder(other,{...cancel,readerId:(await user(other)).id})).error);
  assert.ok((await processReminder(token,{...cancel,id:randomUUID()})).error);
  assert.equal(calls.length,2);
  assert.ok((await processReminder(token,cancel)).cancelled);
  assert.equal(calls[2].url,"https://api.resend.com/emails/"+id+"/cancel");
  await logout(token);
  assert.ok((await processReminder(token,request)).error);
  assert.equal(calls.length,3);
});
