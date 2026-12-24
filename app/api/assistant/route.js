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
import { callLLMProvider, detectAIProvider } from "../../ai-provider.mjs";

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
  const provider = detectAIProvider();
  return NextResponse.json({
    messages: chat.messages,
    engine: provider ? provider.id : "guide",
  });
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
  const cleared = await clearGuideChat(member.id).catch(() => null);
  if (!cleared?.ok) return NextResponse.json({ ok: false }, { status: 503 });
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
    draftField: Number.isInteger(rawCtx.draftField) ? rawCtx.draftField : null,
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
    body.useSavedEntries === true ? latest(member.id).catch(() => null) : null,
    guideNotes().catch(() => ({ rev: 0, items: [] })),
    loadGuideChat(member.id).catch(() => ({ rev: 0, messages: [] })),
  ]);

  const customNotes = trainingDoc?.items || [];
  const insights = cloudPlanner?.data && extractReaderInsights(
    cloudPlanner?.data,
    member.plan === "premium" ? "premium" : "free",
    context,
  );

  const clientHistory = Array.isArray(body?.history)
    ? body.history
        .slice(-10)
        .filter(
          (m) =>
            m &&
            (m.role === "user" || m.role === "assistant") &&
            typeof m.content === "string" &&
            m.content.trim(),
        )
        .map((m) => ({
          role: m.role,
          content: m.content.trim().slice(0, 2000),
        }))
    : [];
  const history =
    Array.isArray(body.history)
      ? clientHistory
      : existingChat.messages.slice(-10).map((m) => ({
          role: m.role,
          content: m.content.slice(0, 800),
        }));

  const provider = detectAIProvider();

  let reply = "";
  let actions = [];
  let mode = "guide";
  let issue = provider ? "incomplete" : "not_configured";

  if (provider) {
    try {
      const systemPrompt = buildSystemPrompt({
        member,
        context,
        progress,
        insights,
        customNotes,
        message,
      });
      const llm = await callLLMProvider(provider, systemPrompt, history, message);
      if (llm?.reply) {
        reply = llm.reply;
        actions = sanitizeActions(llm.actions, member.plan);
        issue = null;
        mode = "llm:" + provider.id;
      }
    } catch (err) {
      issue = err?.issue || (err?.name === "TimeoutError" ? "timeout" :
        err instanceof SyntaxError ? "incomplete" : "unavailable");
      console.warn("[dearher-guide]", provider.id, issue, err?.status);
      if (issue === "blocked") {
        return NextResponse.json({ error: "I couldn't answer this request. Try asking about a specific planner task." }, { status: 422 });
      }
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
      history,
    });
    reply = builtIn.reply;
    actions = sanitizeActions(builtIn.actions, member.plan);
    mode = "guide";
  }

  const now = Date.now();
  const nextMessages = [
    ...(existingChat.messages || []),
    { id: now + "-u", role: "user", content: message, at: now },
    { id: now + "-a", role: "assistant", content: reply, actions, mode, issue, at: now + 1 },
  ].slice(-30);
  const saved = await saveGuideChat(member.id, nextMessages).catch(() => null);

  return NextResponse.json({ reply, actions, mode, issue, synced: Boolean(saved?.ok) });
}
