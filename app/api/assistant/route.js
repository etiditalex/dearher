import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { user, attempt } from "../../storage.mjs";
import {
  clearGuideChat,
  guideNotes,
  latest,
  loadGuideChat,
  saveGuideChat,
} from "../../vault.mjs";
import {
  buildSystemPrompt,
  extractReaderInsights,
  generateBuiltInReply,
  sanitizeActions,
} from "../../assistant-knowledge.mjs";

function parseJsonReply(rawText) {
  if (!rawText || typeof rawText !== "string") return null;
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    const parsed = JSON.parse(candidate);
    if (parsed && typeof parsed.reply === "string" && parsed.reply.trim()) {
      return {
        reply: parsed.reply.trim().slice(0, 2000),
        actions: Array.isArray(parsed.actions) ? parsed.actions : [],
      };
    }
  } catch {
    if (trimmed.length > 0 && !trimmed.startsWith("{")) {
      return { reply: trimmed.slice(0, 2000), actions: [] };
    }
  }
  return null;
}

async function callOpenAI(systemPrompt, history, message) {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) return null;
  const model = process.env.DEARHER_AI_MODEL?.trim() || "gpt-4o-mini";
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.55,
      max_tokens: 450,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        ...history,
        { role: "user", content: message },
      ],
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw Error("OpenAI request failed " + r.status);
  const data = await r.json();
  return parseJsonReply(data?.choices?.[0]?.message?.content);
}

async function callGemini(systemPrompt, history, message) {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return null;
  const model = process.env.DEARHER_AI_MODEL?.trim() || "gemini-2.5-flash";
  const contents = [
    ...history.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    })),
    { role: "user", parts: [{ text: message }] },
  ];
  const r = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: {
          temperature: 0.55,
          maxOutputTokens: 500,
          responseMimeType: "application/json",
        },
      }),
      signal: AbortSignal.timeout(15000),
    },
  );
  if (!r.ok) throw Error("Gemini request failed " + r.status);
  const data = await r.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  return parseJsonReply(text);
}

async function callAnthropic(systemPrompt, history, message) {
  const key = process.env.ANTHROPIC_API_KEY?.trim();
  if (!key) return null;
  const model = process.env.DEARHER_AI_MODEL?.trim() || "claude-3-5-haiku-latest";
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      max_tokens: 480,
      temperature: 0.55,
      system: systemPrompt,
      messages: [...history, { role: "user", content: message }],
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw Error("Anthropic request failed " + r.status);
  const data = await r.json();
  const text = data?.content?.find((c) => c.type === "text")?.text;
  return parseJsonReply(text);
}

function sameOrigin(req) {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = (
    req.headers.get("x-forwarded-host") ||
    req.headers.get("host") ||
    ""
  )
    .split(",")[0]
    .trim()
    .toLowerCase();
  try {
    return new URL(origin).host.toLowerCase() === host;
  } catch {
    return false;
  }
}

export async function GET() {
  const token = (await cookies()).get("dh_session")?.value;
  const member = await user(token);
  if (!member) {
    return NextResponse.json(
      { error: "Please sign in to use Dear Her Guide." },
      { status: 401 },
    );
  }
  const chat = await loadGuideChat(member.id).catch(() => ({
    rev: 0,
    messages: [],
  }));
  return NextResponse.json({ messages: chat.messages });
}

export async function DELETE(req) {
  if (!sameOrigin(req)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const token = (await cookies()).get("dh_session")?.value;
  const member = await user(token);
  if (!member) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }
  await clearGuideChat(member.id).catch(() => {});
  return NextResponse.json({ ok: true });
}

export async function POST(req) {
  if (!sameOrigin(req)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const token = (await cookies()).get("dh_session")?.value;
  const member = await user(token);
  if (!member) {
    return NextResponse.json(
      { error: "Please sign in to use Dear Her Guide." },
      { status: 401 },
    );
  }
  if ((await attempt("ai:" + member.id)) > 40) {
    return NextResponse.json(
      {
        error:
          "You’ve sent many questions recently. Please pause for a few minutes and try again.",
      },
      { status: 429 },
    );
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const message = String(body?.message || "").trim();
  if (!message || message.length > 800) {
    return NextResponse.json(
      { error: "Please enter a question up to 800 characters." },
      { status: 400 },
    );
  }

  const rawCtx = body?.context || {};
  const context = {
    page:
      Number.isInteger(rawCtx.page) && rawCtx.page >= 0 && rawCtx.page < 69
        ? rawCtx.page
        : 0,
    month:
      Number.isInteger(rawCtx.month) && rawCtx.month >= 0 && rawCtx.month < 12
        ? rawCtx.month
        : 0,
    onCards: Boolean(rawCtx.onCards),
    viewMode: ["interactive", "founder", "reading"].includes(rawCtx.viewMode)
      ? rawCtx.viewMode
      : "interactive",
    blankFields: Array.isArray(rawCtx.blankFields)
      ? rawCtx.blankFields
          .filter((s) => typeof s === "string")
          .slice(0, 6)
          .map((s) => s.slice(0, 80))
      : [],
  };

  const rawProg = body?.progress || {};
  const progress = {
    filledCount: Number.isFinite(rawProg.filledCount) ? rawProg.filledCount : 0,
    monthCalendarNotes: Number.isFinite(rawProg.monthCalendarNotes)
      ? rawProg.monthCalendarNotes
      : 0,
    monthIntentions: Number.isFinite(rawProg.monthIntentions)
      ? rawProg.monthIntentions
      : 0,
    monthActions: Number.isFinite(rawProg.monthActions)
      ? rawProg.monthActions
      : 0,
    monthReflection: Number.isFinite(rawProg.monthReflection)
      ? rawProg.monthReflection
      : 0,
  };

  // Fetch reader's own saved planner data, Founder training notes, and synced chat from Supabase
  const [cloudPlanner, trainingDoc, existingChat] = await Promise.all([
    latest(member.id).catch(() => ({ rev: 0, data: null })),
    guideNotes().catch(() => ({ rev: 0, items: [] })),
    loadGuideChat(member.id).catch(() => ({ rev: 0, messages: [] })),
  ]);

  const customNotes = trainingDoc?.items || [];
  const insights = extractReaderInsights(
    cloudPlanner?.data,
    member.plan === "premium" ? "premium" : "free",
    context,
  );

  const clientHistory = Array.isArray(body?.history)
    ? body.history
        .slice(-8)
        .filter(
          (m) =>
            m &&
            (m.role === "user" || m.role === "assistant") &&
            typeof m.content === "string" &&
            m.content.trim(),
        )
        .map((m) => ({
          role: m.role,
          content: m.content.trim().slice(0, 600),
        }))
    : [];
  const history =
    clientHistory.length > 0
      ? clientHistory
      : existingChat.messages.slice(-8).map((m) => ({
          role: m.role,
          content: m.content.slice(0, 600),
        }));

  const hasLLM = Boolean(
    process.env.OPENAI_API_KEY?.trim() ||
      process.env.GEMINI_API_KEY?.trim() ||
      process.env.ANTHROPIC_API_KEY?.trim(),
  );

  let reply = "";
  let actions = [];
  let mode = "guide";

  if (hasLLM) {
    try {
      const systemPrompt = buildSystemPrompt({
        member,
        context,
        progress,
        insights,
        customNotes,
      });
      const llm =
        (await callOpenAI(systemPrompt, history, message)) ||
        (await callGemini(systemPrompt, history, message)) ||
        (await callAnthropic(systemPrompt, history, message));
      if (llm?.reply) {
        reply = llm.reply;
        const parsedActions = sanitizeActions(llm.actions, member.plan);
        actions =
          parsedActions.length > 0
            ? parsedActions
            : sanitizeActions(
                generateBuiltInReply({
                  message,
                  member,
                  context,
                  progress,
                  insights,
                  customNotes,
                }).actions,
                member.plan,
              );
        mode = "llm";
      }
    } catch {
      // Fall back smoothly to built-in Dear Her Guide if upstream LLM fails.
    }
  }

  if (!reply) {
    const builtIn = generateBuiltInReply({
      message,
      member,
      context,
      progress,
      insights,
      customNotes,
    });
    reply = builtIn.reply;
    actions = sanitizeActions(builtIn.actions, member.plan);
    mode = "guide";
  }

  const now = Date.now();
  const nextMessages = [
    ...(existingChat.messages || []),
    { id: now + "-u", role: "user", content: message, at: now },
    { id: now + "-a", role: "assistant", content: reply, actions, at: now + 1 },
  ].slice(-30);
  await saveGuideChat(member.id, nextMessages).catch(() => {});

  return NextResponse.json({ reply, actions, mode, synced: true });
}
