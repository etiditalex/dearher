import test from "node:test";
import assert from "node:assert/strict";
import { callLLMProvider, detectAIProvider } from "../app/ai-provider.mjs";
import { generateBuiltInReply } from "../app/assistant-knowledge.mjs";

const provider = detectAIProvider({ GEMINI_API_KEY: "test-secret", DEARHER_AI_MODEL: "models/gemini-test" });
const ask = () => callLLMProvider(provider, "Guide", [{role:"assistant",content:"What goal?"}], "Plan my week");

test("Gemini uses a schema, preserves follow-ups and joins only visible text", async t => {
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.ok(url.endsWith("/models/gemini-test:generateContent"));
    assert.ok(!url.includes(provider.key));
    assert.equal(opts.headers["x-goog-api-key"], provider.key);
    const request = JSON.parse(opts.body);
    assert.deepEqual(request.generationConfig.responseSchema.required, ["reply","actions"]);
    assert.deepEqual(request.contents.map(c=>c.role), ["model","user"]);
    return Response.json({candidates:[{finishReason:"STOP",content:{parts:[
      {thought:true,text:"hidden"}, {text:'{"reply":"Pick '}, {text:'one goal.","actions":[]}'}
    ]}}]});
  });
  assert.deepEqual(await ask(), {reply:"Pick one goal.",actions:[]});
});

test("No raw JSON, partial answers, blocked content or provider error bodies", async t => {
  const mock = t.mock.method(globalThis,"fetch",async ()=>new Response("private error", {status:429}));
  await assert.rejects(ask(), {issue:"limit",message:"Gemini HTTP 429"});
  for (const [finishReason, expected] of [["MAX_TOKENS",{issue:"incomplete"}],["SAFETY",{issue:"blocked"}],["STOP",SyntaxError]]) {
    mock.mock.mockImplementation(async ()=>Response.json({candidates:[{finishReason,content:{parts:[{text:'{"reply":"partial'}]}}]}));
    await assert.rejects(ask(), expected);
  }
});

test("Planner tips distinguish savings targets, print orders, quotes and weekly plans", () => {
  const guide = message => generateBuiltInReply({message,member:{plan:"free"},context:{page:0,month:0}});
  assert.match(guide("How can I save KSh 12,000 in 6 months?").reply,/2,000 per month/);
  assert.equal(guide("Order a physical planner").actions[0].href,"/?print=1#print");
  assert.match(guide("How much is Premium?").reply,/privately/);
  assert.match(guide("Nisaidie kupanga wiki yangu").reply,/Chagua lengo/);
  assert.deepEqual(guide("What can you do?").actions,[]);
});
