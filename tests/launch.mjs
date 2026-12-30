import test from "node:test";
import assert from "node:assert/strict";
import { clearSyncedPlanner } from "../app/launch.mjs";
test("Cleanup protects unsynced edits, cards and other readers",()=>{
  const key="dearher.2027.a",card="dearher:cards:2027:a:1";
  const cloud={card1:"saved"};
  const map=new Map([[key,JSON.stringify(cloud)],[card,"changed"],["dearher.2027.b","other"]]);
  const store={getItem:k=>map.get(k)??null,removeItem:k=>map.delete(k)};
  assert.equal(clearSyncedPlanner(store,"a",cloud),false);
  assert.equal(map.size,3);
  map.set(card,"saved");
  assert.equal(clearSyncedPlanner(store,"a",{}),false);
  assert.equal(clearSyncedPlanner(store,"a",cloud),true);
  assert.deepEqual([...map],[["dearher.2027.b","other"]]);
});
