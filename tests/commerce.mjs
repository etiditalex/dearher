import test from "node:test";
import assert from "node:assert/strict";
import {persist,latest,ticket,queue,updateTicket} from "../app/vault.mjs";
import {valid} from "../app/records.mjs";
process.env.DEARHER_DB=":memory:";
process.env.DEARHER_STORAGE="local";
test("Private backup versions reject conflicting updates and isolate accounts",async()=>{
 const a={"1-0":"A","12date2":"event","14-0done":true,"mark1":"yes"};
 assert(valid(a));assert(!valid({"1-0":42}));assert(!valid({photo0:"https://example.com"}));
 assert.equal((await persist("one",0,a)).rev,1);
 const results=await Promise.all([persist("one",1,{"1-0":"A2"}),persist("one",1,{"1-0":"A3"})]);
 assert.equal(results.filter(x=>x.conflict).length,1);
 assert.deepEqual((await latest("one",true)).data,a);
 assert.equal((await latest("two")).rev,0);
 assert.equal((await persist("one",0,a)).conflict,true);
});
test("Print orders, support, deduplication, payment status and stale reviews",async()=>{
 const order={name:"Test",email:"buyer@example.org",phone:"+254712345678",town:"Nairobi",qty:2,cover:"Test",subtotal:5998};
 assert.deepEqual(await ticket("Print",order),await ticket("Print",order));
 await ticket("Support",{email:"test@example.org",message:"Help"});
 const {items}=await queue(0);assert.equal(items.length,2);
 const p=items.find(x=>x.kind==="Print"),s=items.find(x=>x.kind==="Support");
 assert.equal(p.email,"buyer@example.org");
 assert.equal(await updateTicket(s.id,0,"Payment confirmed","staff"),false);
 assert.equal(await updateTicket(p.id,0,"Payment details shared","staff"),true);
 assert.equal(await updateTicket(p.id,0,"Closed","staff"),false);
 assert.equal((await queue(0)).items.find(x=>x.kind==="Print").state,"Payment details shared");
});
