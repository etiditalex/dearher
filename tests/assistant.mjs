import test from "node:test";
import assert from "node:assert/strict";
import {
  buildPlannerDirectory,
  buildSystemPrompt,
  extractReaderInsights,
  generateBuiltInReply,
  quickPromptsForContext,
  sanitizeActions,
} from "../app/assistant-knowledge.mjs";
import {
  clearGuideChat,
  deleteGuideNote,
  guideNotes,
  loadGuideChat,
  saveGuideChat,
  saveGuideNote,
} from "../app/vault.mjs";

process.env.DEARHER_DB = ":memory:";
process.env.DEARHER_STORAGE = "local";

test("Assistant knowledge covers all 69 pages & 12 cards while protecting Premium copy", () => {
  const freeDir = buildPlannerDirectory("free");
  const proDir = buildPlannerDirectory("premium");
  assert.equal(freeDir.pages.length, 69);
  assert.equal(freeDir.cards.length, 12);
  assert.equal(proDir.pages.length, 69);
  assert.equal(proDir.cards.length, 12);

  // Free user cannot see locked Premium prompts (e.g. Money with purpose page 7 or Feb card)
  assert.equal(freeDir.pages[7].unlocked, false);
  assert.deepEqual(freeDir.pages[7].prompts, []);
  assert.equal(freeDir.cards[1].unlocked, false);
  assert.ok(!freeDir.cards[1].prompt.includes("How will I show myself love?"));

  // Premium user sees all prompts
  assert.equal(proDir.pages[7].unlocked, true);
  assert.ok(proDir.pages[7].prompts.some((s) => s.includes("KSh")));
  assert.equal(proDir.cards[1].unlocked, true);
  assert.ok(proDir.cards[1].prompt.includes("How will I show myself love?"));

  // Free system prompt never leaks locked text
  const freePrompt = buildSystemPrompt({
    member: { name: "Grace", plan: "free" },
    context: { page: 0, month: 0, onCards: false },
  });
  assert.ok(!freePrompt.includes("My financial action plan"));
  assert.ok(!freePrompt.includes("How will I show myself love?"));
});

test("Assistant gives tailored hints for the user's current page and monthly cards", () => {
  const member = { name: "Grace", plan: "free" };
  const hint = generateBuiltInReply({
    message: "I'm stuck, give me a hint for this page",
    member,
    context: {
      page: 13,
      month: 0,
      onCards: false,
      blankFields: ["My top three priorities", "My money goal (KSh) and next step"],
    },
  });
  assert.match(hint.reply, /January intentions/i);
  assert.match(hint.reply, /KSh/i);
  assert.ok(hint.actions.length >= 1);

  const cardHint = generateBuiltInReply({
    message: "Give me a hint for this card",
    member,
    context: { page: 0, month: 0, onCards: true },
  });
  assert.match(cardHint.reply, /New beginnings/i);
  assert.match(cardHint.reply, /What am I ready to begin/i);

  const lockedCard = generateBuiltInReply({
    message: "Give me a hint for this card",
    member,
    context: { page: 0, month: 1, onCards: true },
  });
  assert.match(lockedCard.reply, /Premium/i);
  assert.ok(lockedCard.actions.some((a) => a.href === "/?plans=1"));
});

test("Assistant navigates to pages, life areas, features, and sanitizes actions", () => {
  const pro = { name: "Amina", plan: "premium" };
  const vision = generateBuiltInReply({
    message: "Take me to my vision board",
    member: pro,
    context: { page: 0, month: 0 },
  });
  assert.ok(vision.actions.some((a) => a.href === "/#4/0"));

  const marchRef = generateBuiltInReply({
    message: "Open March reflection",
    member: pro,
    context: { page: 0, month: 0 },
  });
  assert.ok(marchRef.actions.some((a) => a.href === "/#23/2"));

  const focusHelp = generateBuiltInReply({
    message: "How do I exit focus mode?",
    member: pro,
    context: { page: 13, month: 0 },
  });
  assert.match(focusHelp.reply, /Exit focus/i);

  const chips = quickPromptsForContext({ page: 14, month: 0, onCards: false });
  assert.ok(chips.length >= 3);

  const safe = sanitizeActions(
    [
      { label: "Bad JS", href: "javascript:alert(1)" },
      { label: "External", href: "https://example.org" },
      { label: "Good page", href: "/#4/0" },
      { label: "Good card", href: "/cards?month=1" },
    ],
    "free",
  );
  assert.deepEqual(safe, [
    { label: "Good page", href: "/#4/0" },
    { label: "Good card", href: "/cards?month=1" },
  ]);
});

test("Assistant personalises coaching from saved Supabase planner data, Founder training notes, and chat history", async () => {
  const member = { id: "reader-ai-1", name: "Esther", plan: "free" };
  const savedPlanner = {
    "5-0": "Steadiness",
    "5-1": "Faith, Health, Savings",
    "13-0": "Save KSh 5,000 monthly",
    "14-0": "Open separate savings pot",
    "14-0done": true,
    card1: "Begin 2027 with calm faith",
  };
  const insights = extractReaderInsights(savedPlanner, "free", { page: 14, month: 0 });
  assert.equal(insights.word2027, "Steadiness");
  assert.equal(insights.monthIntentions.length, 1);
  assert.equal(insights.monthActions[0].done, true);

  // Progress recap uses real saved goals
  const recap = generateBuiltInReply({
    message: "What have I written so far?",
    member,
    context: { page: 0, month: 0 },
    insights,
  });
  assert.match(recap.reply, /Steadiness/);
  assert.match(recap.reply, /Save KSh 5,000/);

  // Action plan hint weaves in saved monthly intentions
  const actionHint = generateBuiltInReply({
    message: "Give me a hint for this page",
    member,
    context: { page: 14, month: 0 },
    insights,
  });
  assert.match(actionHint.reply, /Save KSh 5,000/);

  // Founder training notes round-trip through vault & override/enrich answers
  const saved = await saveGuideNote(
    {
      title: "M-Pesa Sunday reset",
      keywords: "mpesa, sunday reset, money check",
      page: 13,
      answer: "Every Sunday at 7pm, review your M-Pesa statement for 5 minutes and move 10% to your savings pot.",
      ctaLabel: "Open January intentions →",
      ctaHref: "/#13/0",
    },
    "admin@example.org",
  );
  assert.equal(saved.ok, true);
  const { items } = await guideNotes();
  assert.equal(items.length, 1);

  const trainedReply = generateBuiltInReply({
    message: "How do I do an mpesa check?",
    member,
    context: { page: 0, month: 0 },
    insights,
    customNotes: items,
  });
  assert.match(trainedReply.reply, /M-Pesa Sunday reset/);
  assert.match(trainedReply.reply, /Sunday at 7pm/);
  assert.ok(trainedReply.actions.some((a) => a.href === "/#13/0"));

  // Page-linked founder note appears automatically inside page hint
  const pageHintWithFounderTip = generateBuiltInReply({
    message: "Give me a hint for this page",
    member,
    context: { page: 13, month: 0 },
    insights,
    customNotes: items,
  });
  assert.match(pageHintWithFounderTip.reply, /Dear Her tip \(M-Pesa Sunday reset\)/);

  assert.equal(await deleteGuideNote(saved.id, "admin@example.org"), true);
  assert.equal((await guideNotes()).items.length, 0);

  // Synced chat history per reader
  const chatRes = await saveGuideChat(member.id, [
    { id: "1", role: "user", content: "Where do I start?" },
    { id: "2", role: "assistant", content: "Start with My year at a glance.", actions: [{ label: "Open →", href: "/#5/0" }] },
  ]);
  assert.equal(chatRes.ok, true);
  const loaded = await loadGuideChat(member.id);
  assert.equal(loaded.messages.length, 2);
  assert.equal(loaded.messages[1].actions[0].href, "/#5/0");
  await clearGuideChat(member.id);
  assert.equal((await loadGuideChat(member.id)).messages.length, 0);
});
