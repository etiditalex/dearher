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
  assert.match(guide("How much is Premium?").reply,/KSh 2,499/);
  assert.match(guide("Order a physical planner").reply,/KSh 2,999/);
  assert.match(guide("Nisaidie kupanga wiki yangu").reply,/Chagua lengo/);
  assert.deepEqual(guide("What can you do?").actions,[]);
});
import { buildPlannerDirectory, buildSystemPrompt } from "../app/assistant-knowledge.mjs";
import { pageAnswer, reference, pageNumber } from "../app/guide-pages.mjs";
import founder from "../app/founder.json" with {type:"json"};

const pages = buildPlannerDirectory("premium").pages;

test("Every Founder Edition page uses the visible order and correct internal destination", () => {
  assert.equal(founder.order.length,69);
  const content = reference(pages);
  founder.order.forEach((id,i) => {
    assert.equal(pageNumber(id),i+1);
    const answer = pageAnswer(pages,{page:0},"What is on page "+(i+1)+"?");
    assert.ok(answer.reply.includes(pages[id].title),answer.reply);
    if (id) assert.equal(answer.actions[0].href,pages[id].href);
    for(const prompt of pages[id].prompts) assert.ok(content.includes(prompt));
  });
  assert.match(content,/Habakkuk 2:2/);
  assert.match(pageAnswer(pages,{page:0},"page 70").reply,/1 to 69/);
});

test("Each writable field has a reviewable fallback and is specifically targeted for AI drafting", () => {
  for (const p of pages) {
    p.prompts.forEach((label,draftField) => {
      const context = {page:p.id,draftField};
      const message = "Draft an entry for "+label;
      const result = pageAnswer(pages,context,message);
      assert.ok(result?.reply?.trim(),label);
      assert.doesNotMatch(result.reply,/undefined|Open Membership|Here are grounded/);
      assert.deepEqual(result.actions,[]);
      const prompt = buildSystemPrompt({member:{plan:"premium"},context,message});
      assert.ok(prompt.includes("Requested field: "+label));
      assert.match(prompt,/ONLY the finished entry/);
    });
  }
});

test("Specific questions and writing requests take priority over topic keywords", () => {
  const ask = (page,message) => pageAnswer(pages,{page},message).reply;
  assert.match(ask(13,"write a prayer about my family"),/protect my family/);
  assert.match(ask(13,"write me an affirmation"),/I trust/);
  assert.match(ask(5,"help me write my three priorities"),/savings/);
  assert.match(ask(0,"Page 3, which scripture is mentioned?"),/Habakkuk/);
  assert.match(ask(7,"What is the second question?"),/Debt or spending/);
  const free = buildPlannerDirectory("free").pages;
  assert.doesNotMatch(reference(free),/My financial action plan/);
  assert.match(pageAnswer(free,{page:0},"Write field 3 on page 9").reply,/Premium/);
});
