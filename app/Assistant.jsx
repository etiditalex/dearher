"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  Copy,
  Lightbulb,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { months as monthPages } from "./planner.mjs";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const COLOURING_PAGES = [24, 37, 50, 63];

function quickPromptsForContext({ page = 0, month = 0, onCards = false, locked = false }) {
  if (locked) {
    return [
      "What is included in Premium?",
      "Take me to January’s free pages",
      "Where should I start today?",
    ];
  }
  if (onCards) {
    const name = MONTH_NAMES[month] || "this month";
    return [
      "Give me a hint for this card",
      `How do I colour & write on ${name}’s card?`,
      `Open ${name}’s monthly planner`,
    ];
  }
  if (page === 0) {
    return [
      "Where should I start?",
      "Help me plan this week",
      "Help me build a realistic KSh savings plan",
      "I feel overwhelmed — help me reset",
    ];
  }
  if (page === 68) {
    return [
      "Where should I start after reading this?",
      "Take me to My vision for 2027",
      "Open January intentions",
    ];
  }
  if (COLOURING_PAGES.includes(page)) {
    return [
      "How do I colour on this page?",
      "Take me back to my monthly planner",
      "Show me my monthly cards",
    ];
  }
  const mIdx = monthPages.findIndex((start) => page >= start && page < start + 4);
  if (mIdx >= 0) {
    const offset = page - monthPages[mIdx];
    if (offset === 0) {
      return [
        "How should I use this calendar?",
        "Help me pick key dates to mark",
        "Take me to this month’s intentions",
      ];
    }
    if (offset === 2) {
      return [
        "Help me break down this week",
        "Give me an example weekly action",
        "Open this month’s reflection",
      ];
    }
  }
  return [
    "Give me a hint for this page",
    "Help me start writing",
    "What should I do next?",
  ];
}

function sourceLabel(msg) {
  if (msg.mode === "llm:gemini") return "Gemini";
  if (msg.mode?.startsWith("llm:")) return "AI guide";
  if (msg.mode !== "guide") return "";
  const reasons = {
    timeout: "AI timed out",
    configuration: "AI setup needs attention",
    limit: "AI request limit reached",
    incomplete: "AI reply incomplete",
    not_configured: "AI not connected",
  };
  return "Planner tips / " + (reasons[msg.issue] || "AI unavailable");
}

function FormattedReply({ text }) {
  const lines = String(text || "").split("\n");
  return (
    <div className="dhGuideText">
      {lines.map((line, i) => {
        if (!line.trim()) return <div key={i} className="dhGuideGap" />;
        const parts = line.split(/(\*\*[^*]+\*\*|\*[^*\n]+\*)/g);
        return (
          <p key={i}>
            {parts.map((part, j) =>
              part.startsWith("**") && part.endsWith("**") ? (
                <strong key={j}>{part.slice(2, -2)}</strong>
              ) : part.startsWith("*") && part.endsWith("*") && part.length > 2 ? (
                <em key={j}>{part.slice(1, -1)}</em>
              ) : (
                <span key={j}>{part}</span>
              ),
            )}
          </p>
        );
      })}
    </div>
  );
}

export default function Assistant({ member, context, progress, onNavigate, draftFields = [], onInsertDraft }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [useSavedEntries, setUseSavedEntries] = useState(false);
  const [field, setField] = useState("");
  useEffect(() => { setField(""); }, [context?.page, context?.onCards, member?.id]);
  const writing = field !== "" && !!draftFields[Number(field)];
  const changed = useRef(false);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const storageKey = "dh.guide." + (member?.id || "anon");

  const firstName =
    member?.name && member.name !== "Reader"
      ? member.name.trim().split(/\s+/)[0]
      : "";

  const quickPrompts = quickPromptsForContext({
    page: context?.page ?? 0,
    month: context?.month ?? 0,
    onCards: Boolean(context?.onCards),
    locked: Boolean(context?.locked),
  });

  useEffect(() => {
    let cancelled = false;
    changed.current = false;
    setUseSavedEntries(false);
    setMessages([]);
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) || "null");
      if (Array.isArray(saved) && saved.length) setMessages(saved.slice(-30));
    } catch {}
    if (member?.id) {
      fetch("/api/assistant", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (cancelled || changed.current || !Array.isArray(data?.messages)) return;
          if (data.messages.length > 0) {
            setMessages(data.messages.slice(-30));
          }
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [storageKey, member?.id]);

  async function resetChat() {
    if (busy) return;
    changed.current = true;
    setBusy(true);
    try {
      const res = await fetch("/api/assistant", { method: "DELETE" });
      if (!res.ok) throw new Error();
      setMessages([]);
      setUseSavedEntries(false);
    } catch {
      window.alert("Couldn't start a new chat. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    try {
      if (messages.length) {
        sessionStorage.setItem(storageKey, JSON.stringify(messages.slice(-24)));
      } else {
        sessionStorage.removeItem(storageKey);
      }
    } catch {}
  }, [messages, storageKey]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    const t = setTimeout(() => inputRef.current?.focus(), 60);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (open && listRef.current) {
      const list = listRef.current;
      const last = list.lastElementChild;
      list.scrollTop = !busy && last?.classList.contains("isBot")
        ? list.scrollTop + last.getBoundingClientRect().top - list.getBoundingClientRect().top - 12
        : list.scrollHeight;
    }
  }, [messages, busy, open]);

  async function ask(rawText) {
    const drafting = rawText == null && writing;
    const index = drafting ? Number(field) : null;
    const text = String(rawText ?? input).trim() || (drafting ? "Draft an entry for " + draftFields[index] : "");
    if (!text || busy) return;
    changed.current = true;
    const userMsg = { id: Date.now() + "-u", role: "user", content: text };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setField("");
    setBusy(true);
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        signal: AbortSignal.timeout(40000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          useSavedEntries,
          history: messages.filter((m) => !m.failed).slice(-10).map((m) => ({
            role: m.role,
            content: m.content,
          })),
          context: {
            draftField: index,
            page: context?.page ?? 0,
            month: context?.month ?? 0,
            onCards: Boolean(context?.onCards),
            viewMode: context?.viewMode || "interactive",
            blankFields: context?.blankFields || [],
          },
          progress: progress || {},
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || typeof data.reply !== "string" || !data.reply.trim()) {
        setMessages((old) => [
          ...old,
          {
            id: Date.now() + "-e", failed: true,
            role: "assistant",
            content:
              data.error ||
              "I couldn’t reach your planning guide right now. Please try again in a moment.",
            actions: [],
          },
        ]);
      } else {
        setMessages((old) => [
          ...old,
          {
            id: Date.now() + "-a",
            role: "assistant",
            content: data.reply,
            draft: drafting ? { page: context.page, index, label: draftFields[index] } : null,
            mode: data.mode, issue: data.issue, synced: data.synced,
            actions: Array.isArray(data.actions) ? data.actions : [],
          },
        ]);
      }
    } catch {
      setMessages((old) => [
        ...old,
        {
          id: Date.now() + "-e", failed: true,
          role: "assistant",
          content:
            "The guide did not respond. Check your connection and try again.",
          actions: [],
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  function handleAction(action) {
    if (onNavigate) onNavigate(action);
    else if (action?.href) window.location.assign(action.href);
    if (window.innerWidth <= 900) setOpen(false);
  }

  async function copyMessage(msg) {
    try {
      await navigator.clipboard.writeText(msg.content.replaceAll("**", ""));
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId((cur) => (cur === msg.id ? null : cur)), 1800);
    } catch {}
  }

  return (
    <div className="dhGuideRoot">
      {open && (
        <section
          className="dhGuidePanel"
          role="dialog"
          aria-label="Dear Her Planning Guide"
        >
          <div className="dhGuideHead">
            <div className="dhGuideTitle">
              <span className="dhGuideBadge">
                <Sparkles aria-hidden="true" />
              </span>
              <div>
                <strong>Dear Her Guide</strong>
                <small>
                  {context?.title
                    ? "Helping with: " + context.title
                    : "Your 2027 planning companion"}
                </small>
              </div>
            </div>
            <div className="dhGuideHeadBtns">
              {messages.length > 0 && (
                <button
                  type="button"
                  aria-label="Start a new chat"
                  title="New chat"
                  disabled={busy} onClick={resetChat}
                >
                  <RotateCcw aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                aria-label="Close planning guide"
                title="Close"
                onClick={() => setOpen(false)}
              >
                <X aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="dhGuideBody" role="log" aria-label="Guide conversation" ref={listRef}>
            {messages.length === 0 ? (
              <div className="dhGuideWelcome">
                <p>
                  {firstName ? `Hi ${firstName} — ` : "Hi there — "}I know every
                  page of your 2027 planner and all 12 Monthly Cards. Ask me to
                  take you anywhere, help you plan your week, or give you a
                  gentle hint whenever a prompt feels hard to start.
                </p>
                <div className="dhGuideChips">
                  {quickPrompts.map((prompt) => (
                    <button
                      type="button"
                      key={prompt}
                      onClick={() => ask(prompt)}
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={"dhGuideMsg " + (msg.role === "user" ? "isUser" : "isBot")}
                  >
                    {msg.role === "assistant" ? (
                      <>
                        <small>{sourceLabel(msg)}{msg.synced === false && " / Chat not synced"}</small>
                        {msg.draft && <strong style={{display:"block",fontSize:12}}>{msg.draft.label}</strong>}
                        <FormattedReply text={msg.content} />
                        {msg.draft && msg.draft.page === context.page &&
                          draftFields[msg.draft.index] === msg.draft.label && (
                          context.blankFields?.includes(msg.draft.label) ?
                            <button type="button" className="dhGuideHintBtn" onClick={() => {
                              onInsertDraft(msg.draft.index, msg.content.replaceAll("**", ""));
                              setOpen(false);
                            }}>Add to blank field</button>
                            : <small>This field already has text. Copy to edit separately.</small>
                        )}
                        {msg.actions?.length > 0 && (
                          <div className="dhGuideActions">
                            {msg.actions.map((a, idx) => (
                              <button
                                type="button"
                                key={a.href + idx}
                                className="dhGuideNavBtn"
                                onClick={() => handleAction(a)}
                              >
                                {a.label}
                                {!a.label.endsWith("→") && (
                                  <ArrowRight aria-hidden="true" />
                                )}
                              </button>
                            ))}
                          </div>
                        )}
                        <button
                          type="button"
                          className="dhGuideCopy"
                          onClick={() => copyMessage(msg)}
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check aria-hidden="true" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy aria-hidden="true" /> Copy
                            </>
                          )}
                        </button>
                      </>
                    ) : (
                      <p>{msg.content}</p>
                    )}
                  </div>
                ))}
                {busy && (
                  <div className="dhGuideMsg isBot dhGuideTyping" role="status">
                    Thinking with you…
                  </div>
                )}
              </>
            )}
          </div>

          <div className="dhGuideQuickBar" style={{flexWrap: "wrap", gap: 6}}>
            <button
              type="button"
              className="dhGuideHintBtn"
              disabled={busy}
              onClick={() => ask("Give me a hint for this page")}
            >
              <Lightbulb aria-hidden="true" /> Hint for this page
            </button>
            <label style={{fontSize: 12, display: "flex", alignItems: "center"}}>
              <input type="checkbox" checked={useSavedEntries} disabled={busy}
                onChange={(e) => setUseSavedEntries(e.target.checked)} />
              Share saved entries with AI
            </label>
          </div>

          {draftFields.length > 0 && (
            <select aria-label="Choose a field for writing help" value={field} disabled={busy}
              style={{margin:"6px 12px 0",padding:6,maxWidth:"calc(100% - 24px)",border:"1px solid #ded6ca",borderRadius:10,color:"#21483d",background:"white",fontSize:14}}
              onChange={e => setField(e.target.value)}>
              <option value="">Ask a question or choose a field to draft</option>
              {draftFields.map((label,i) => <option key={i} value={i}>Write for me - {label}</option>)}
            </select>
          )}
          <form
            className="dhGuideForm"
            onSubmit={(e) => {
              e.preventDefault();
              ask();
            }}
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              maxLength={800}
              onChange={(e) => setInput(e.target.value)}
              placeholder={writing ? "Optional details, then send for a draft" : "Ask for a hint, help planning, or a page."}
              aria-label="Ask Dear Her Guide"
            />
            <button
              type="submit"
              disabled={busy || (!writing && !input.trim())}
              aria-label="Send message"
            >
              <Send aria-hidden="true" />
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        className={"dhGuideFab" + (open ? " isOpen" : "")}
        aria-expanded={open}
        aria-label={open ? "Close Dear Her Guide" : "Open Dear Her Guide"}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? <X aria-hidden="true" /> : <Sparkles aria-hidden="true" />}
        <span>{open ? "Close" : "Guide"}</span>
      </button>
    </div>
  );
}
