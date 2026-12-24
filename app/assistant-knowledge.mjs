import book from "./book.json" with { type: "json" };
import cardText from "./cards/text.json" with { type: "json" };
import { edition } from "./accounts.mjs";
import { months as monthPages } from "./planner.mjs";

export const MONTH_NAMES = [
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

export const COLOURING_PAGES = [24, 37, 50, 63];

export function pageMonthIndex(p) {
  const idx = monthPages.findIndex((start) => p >= start && p < start + 4);
  return idx >= 0 ? idx : -1;
}

export function pageHref(p, m = 0) {
  const own = pageMonthIndex(p);
  return "/#" + p + "/" + (own >= 0 ? own : m);
}

export function cardHref(monthNumber) {
  return "/cards?month=" + Math.min(12, Math.max(1, monthNumber));
}

export function pageKind(p) {
  if (p === 0) return "home";
  if (p === 68) return "founder-letter";
  if (COLOURING_PAGES.includes(p)) return "colouring";
  const page = book[p];
  if (!page) return "prompts";
  if (page[2] === "Mon") return "calendar";
  if (page[0]?.endsWith("action plan")) return "actions";
  return "prompts";
}

export function buildPlannerDirectory(plan) {
  const accessible = edition(book, plan);
  const pages = book.map((entry, id) => {
    const unlocked = accessible[id].length > 1;
    const m = pageMonthIndex(id);
    const kind = pageKind(id);
    const prompts =
      unlocked && kind !== "calendar" && kind !== "colouring" && id !== 0 && id !== 68
        ? entry.slice(2)
        : [];
    return {
      id,
      title: id === 0 ? "Home / Cover" : entry[0],
      subtitle: unlocked ? entry[1] || "" : "Premium page",
      kind,
      month: m >= 0 ? m + 1 : null,
      unlocked,
      href: pageHref(id, m >= 0 ? m : 0),
      prompts,
    };
  });
  const cards = MONTH_NAMES.map((name, i) => {
    const unlocked = i === 0 || plan === "premium";
    const front = cardText[i * 2];
    const back = cardText[i * 2 + 1];
    return {
      month: i + 1,
      name,
      theme: front[2],
      scripture: unlocked ? front.at(-4) || "" : "",
      prompt: unlocked ? back[1] : "Premium monthly card",
      unlocked,
      href: cardHref(i + 1),
    };
  });
  return { pages, cards };
}

export function quickPromptsForContext({ page = 0, month = 0, onCards = false, locked = false }) {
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
  const kind = pageKind(page);
  if (kind === "home") {
    return [
      "Where should I start?",
      "Help me plan this week",
      "Take me to my vision board",
      "What’s inside this planner?",
    ];
  }
  if (kind === "calendar") {
    return [
      "How should I use this calendar?",
      "Help me pick key dates to mark",
      "Take me to this month’s intentions",
    ];
  }
  if (kind === "actions") {
    return [
      "Help me break down this week",
      "Give me an example weekly action",
      "Open this month’s reflection",
    ];
  }
  if (kind === "colouring") {
    return [
      "How do I colour on this page?",
      "Take me back to my monthly planner",
      "Show me my monthly cards",
    ];
  }
  if (kind === "founder-letter") {
    return [
      "Where should I start after reading this?",
      "Take me to My vision for 2027",
      "Open January intentions",
    ];
  }
  return [
    "Give me a hint for this page",
    "Help me start writing",
    "What should I do next?",
  ];
}

const PROMPT_HINTS = [
  [/belongs to/i, "Write your full name — or the version of your name that feels warmest to you (e.g., “Grace Wanjiku”)."],
  [/gifted with love/i, "If you bought this planner for yourself, write “Myself, with love” — gifting yourself clarity counts!"],
  [/personal message/i, "One gentle sentence to welcome yourself whenever you open the planner, e.g., “Slow down, breathe, and take it one faithful step at a time.”"],
  [/want to remember/i, "Think of a truth you easily forget on busy days — e.g., “My pace is allowed to be steady, not rushed.”"],
  [/give myself permission/i, "Name one thing you’ve felt guilty about — resting without earning it, saying no kindly, or beginning again."],
  [/promise to myself/i, "Keep it small and keepable: “I promise to check in with myself every Sunday evening for ten quiet minutes.”"],
  [/dear future me/i, "Start like a warm note to a close friend: “Dear future me, as I write this at the start of 2027, I’m hopeful about…”"],
  [/hope you have learned/i, "Name one lesson you’re still practising right now — trusting God with timing, protecting your peace, or asking for help."],
  [/with love/i, "Sign off with your name, today’s date, and one word describing your heart right now."],
  [/want to feel/i, "Choose 3 feeling words instead of tasks — e.g., “Grounded, unhurried, confident, and deeply peaceful.”"],
  [/want to create/i, "Think of something tangible or relational: a calmer home routine, a side project, a stronger savings cushion, or healthier habits."],
  [/want to experience/i, "Picture 2–3 specific moments you’d love to remember in December — a quiet weekend trip, a dinner with loved ones, or learning a new skill."],
  [/word for 2027/i, "Pick one anchor word to filter decisions all year — words like Steadiness, Rooted, Courage, Grace, Obedience, or Clarity."],
  [/three priorities/i, "Choose at most 3 pillars so your energy stays focused — e.g., 1) Spiritual rhythm, 2) Consistent savings, 3) Rest & health."],
  [/leave behind/i, "Name one habit, fear, or pressure that won’t serve you in 2027 — like comparison, over-committing, or perfectionism."],
  [/prayer for the year|prayer or affirmation/i, "Keep it honest and short: “Lord, order my steps, give me wisdom with my time, and anchor my heart in peace.”"],
  [/grateful for/i, "Start small and specific: one person, one answered prayer, and one ordinary comfort from this week."],
  [/verse or truth/i, "Choose a short verse you can recall in 5 seconds (like Proverbs 16:9, Isaiah 43:19, or Philippians 1:6) or a simple anchor truth."],
  [/savings target|money goal/i, "Make it concrete in KSh: write a realistic monthly amount first (even KSh 2,000–5,000/month adds up) and the exact day you’ll move it aside."],
  [/debt or spending/i, "Pick just ONE leak to watch (impulse deliveries, unplanned transfers, or untracked M-Pesa spends) without shaming yourself."],
  [/financial action plan/i, "List 2–3 simple systems: a weekly 10-minute money check, a separate savings pot, and a pause rule before non-essential buys."],
  [/skills i want/i, "Pick 1 practical skill that directly helps your work or business this quarter (e.g., pitching, financial literacy, speaking, or a digital tool)."],
  [/career or business milestone/i, "Describe one clear milestone you’ll recognise when it happens — launching an offer, updating your portfolio, or growing a client base."],
  [/people and opportunities/i, "Name 2 people to reach out to (a mentor, peer, or collaborator) and 1 room or community to show up in."],
  [/movement and hydration/i, "Choose a gentle baseline you can keep even on tired weeks — e.g., a 20-minute walk 3x a week and a glass of water before tea/coffee."],
  [/rest and nourishment/i, "Focus on one bedtime boundary (screens off 30 minutes earlier) and one simple meal habit that energises you."],
  [/appointments and support/i, "Write down any check-ups you’ve postponed (dental, eye, general check-up, or counselling) so they leave your head and enter your calendar."],
  [/people i want to show up/i, "Name 2–3 people who matter most this season and one small way to stay present (a weekly call, a visit, or praying for them)."],
  [/boundaries/i, "Frame boundaries warmly: “I will protect my Sunday afternoons for rest” or “I’ll take 24 hours before saying yes to new commitments.”"],
  [/time for connection/i, "Put one recurring rhythm on the calendar — like a monthly lunch with a friend or phone-free family dinner."],
  [/places i want to visit/i, "Mix one nearby day-trip (a park, café, or nature trail) with one bigger dream destination."],
  [/experiences i want/i, "Think of something playful or new — a pottery class, solo coffee date, sunrise walk, or reading a book just for fun."],
  [/joy list/i, "List 5 tiny, free or low-cost things that lift your mood on hard days (worship music, fresh flowers, a hot shower, journaling, calling a friend)."],
  [/top three priorities/i, "Ask: “If only 3 things move forward this month, which ones will make me feel proud and peaceful?” Keep each to one short line."],
  [/wellness and self-care/i, "Pick one repeatable habit for the next 4 weeks — e.g., sleeping by 10:30 pm or taking a quiet 15-minute walk after work."],
  [/week \d/i, "Pick ONE main outcome for that week (not a 10-item to-do list) — start with a verb, e.g., “Set up January budget & move savings” or “Book check-up.”"],
  [/what went well/i, "Count quiet wins too — a boundary you kept, a day you rested, a hard conversation you handled with grace."],
  [/challenged me/i, "Write without self-judgment: “What felt heavy was… and what it taught me for next month is…”"],
  [/carry into next month/i, "Choose ONE habit or mindset that worked well this month and deserves to come with you into the next."],
  [/proudest moments/i, "Flip back through your monthly reflections and highlight 3 moments where you showed up bravely."],
  [/lessons i will keep/i, "Finish this sentence: “This year taught me that I thrive when I…”"],
  [/ways i have grown/i, "Compare how you respond to stress, boundaries, or faith today versus January — notice even quiet growth."],
  [/releasing/i, "Write down any disappointment, expectation, or habit you’re laying down gently before 2028."],
  [/taking with me/i, "Name the peace, habits, people, or confidence you want to carry forward."],
  [/thoughts|final word/i, "There’s no right format here — write a short prayer, a list of dreams still forming, or three words blessing your next chapter."],
];

function hintForPrompt(label) {
  for (const [pattern, text] of PROMPT_HINTS) {
    if (pattern.test(label)) return text;
  }
  return "Start with one honest sentence — don’t worry about making it polished. Even two or three bullet points is enough to get moving.";
}

function cardHint(monthNumber) {
  const idx = (Math.min(12, Math.max(1, monthNumber)) - 1) * 2;
  const front = cardText[idx];
  const back = cardText[idx + 1];
  const theme = front?.[2] || "this month";
  const scripture = front?.at(-4) || "";
  const prompt = back?.[1] || "";
  return {
    theme,
    scripture,
    prompt,
    starter:
      `Take a slow breath and look at the theme **${theme}** (${scripture}). For “${prompt}”, try finishing one of these lines directly on the 3 ruled lines of the back card:\n` +
      `• “One small step I feel invited to take this month is…”\n` +
      `• “I want to honour ${theme.toLowerCase()} by…”\n` +
      `• “Right now, what matters most to me is…”`,
  };
}

function uniqueActions(list) {
  const seen = new Set();
  const out = [];
  for (const item of list) {
    if (!item || !item.label || !item.href) continue;
    const key = item.href + "|" + (item.mode || "");
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
    if (out.length >= 4) break;
  }
  return out;
}

export function sanitizeActions(rawActions, plan) {
  if (!Array.isArray(rawActions)) return [];
  const valid = [];
  for (const a of rawActions) {
    if (!a || typeof a !== "object") continue;
    const label = String(a.label || "").trim().slice(0, 60);
    const href = String(a.href || "").trim();
    if (!label || !href) continue;
    const safeHref =
      /^\/#([0-9]|[1-5][0-9]|6[0-8])\/([0-9]|1[01])$/.test(href) ||
      /^\/cards\?month=([1-9]|1[0-2])$/.test(href) ||
      href === "/?plans=1" ||
      href === "/?print=1#print" ||
      href === "/?help=1#help" ||
      href === "/";
    if (!safeHref) continue;
    const mode = ["interactive", "founder", "reading", "reminders"].includes(a.mode)
      ? a.mode
      : undefined;
    valid.push({ label, href, ...(mode ? { mode } : {}) });
  }
  return uniqueActions(valid);
}

const clip = (s, max = 110) => {
  const clean = String(s || "").trim().replace(/\s+/g, " ");
  if (!clean) return "";
  return clean.length > max ? clean.slice(0, max - 1) + "…" : clean;
};

export function extractReaderInsights(plannerData, plan, context = {}) {
  const d = plannerData && typeof plannerData === "object" ? plannerData : {};
  const dir = buildPlannerDirectory(plan);
  const m = Number.isInteger(context.month) && context.month >= 0 && context.month < 12 ? context.month : 0;
  const p = Number.isInteger(context.page) && context.page >= 0 && context.page < 69 ? context.page : 0;
  const start = monthPages[m] ?? 12;
  const canRead = (id) => Boolean(dir.pages[id]?.unlocked);

  const filledCount = Object.entries(d).filter(([k, v]) => {
    if (typeof v !== "string" || !v.trim()) return false;
    if (/^(art|photo|cardArt)\d{1,2}$/.test(k) || k === "lastRead") return false;
    return true;
  }).length;

  const monthIntentions = canRead(start + 1)
    ? dir.pages[start + 1].prompts
        .map((label, i) => ({ label, value: clip(d[start + 1 + "-" + i]) }))
        .filter((x) => x.value)
    : [];

  const monthActions = canRead(start + 2)
    ? dir.pages[start + 2].prompts
        .map((label, i) => ({
          week: i + 1,
          label,
          value: clip(d[start + 2 + "-" + i]),
          done: Boolean(d[start + 2 + "-" + i + "done"]),
        }))
        .filter((x) => x.value)
    : [];

  const monthCalendarNotes = canRead(start)
    ? Object.entries(d)
        .filter(([k, v]) => k.startsWith(start + "date") && typeof v === "string" && v.trim())
        .map(([k, v]) => ({ day: Number(k.slice((start + "date").length)), note: clip(v, 70) }))
        .filter((x) => Number.isInteger(x.day))
        .sort((a, b) => a.day - b.day)
    : [];

  const monthReflection = canRead(start + 3)
    ? dir.pages[start + 3].prompts
        .map((label, i) => ({ label, value: clip(d[start + 3 + "-" + i]) }))
        .filter((x) => x.value)
    : [];

  const cardUnlocked = m === 0 || plan === "premium";
  const cardNote = cardUnlocked ? clip(d["card" + (m + 1)]) : "";

  const curPage = dir.pages[p];
  const blankFieldsOnCurrent = context.onCards
    ? cardUnlocked && !cardNote
      ? [dir.cards[m]?.prompt || "Monthly reflection"]
      : []
    : curPage?.unlocked && curPage.prompts.length
      ? curPage.prompts.filter((_, i) => !String(d[p + "-" + i] || "").trim())
      : [];

  return {
    filledCount,
    word2027: canRead(5) ? clip(d["5-0"], 60) : "",
    yearlyPriorities: canRead(5) ? clip(d["5-1"], 130) : "",
    leavingBehind: canRead(5) ? clip(d["5-2"], 100) : "",
    visionFeel: canRead(4) ? clip(d["4-0"], 100) : "",
    visionCreate: canRead(4) ? clip(d["4-1"], 100) : "",
    promise: canRead(2) ? clip(d["2-2"], 100) : "",
    monthName: MONTH_NAMES[m] || "January",
    monthIntentions,
    monthActions,
    monthCalendarNotes,
    monthReflection,
    cardNote,
    blankFieldsOnCurrent,
  };
}

export function matchCustomNotes({ message = "", context = {}, customNotes = [] }) {
  if (!Array.isArray(customNotes) || !customNotes.length) {
    return { bestDirect: null, pageNotes: [], topForPrompt: [] };
  }
  const low = String(message || "").trim().toLowerCase();
  const tokens = low.split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
  const targetPage = context.onCards ? -1 : Number.isInteger(context.page) ? context.page : 0;

  const pageNotes = customNotes.filter((n) => n && n.page === targetPage);
  const scored = customNotes
    .map((note) => {
      let score = 0;
      const titleLow = String(note.title || "").toLowerCase();
      const kws = Array.isArray(note.keywords) ? note.keywords : [];
      for (const kw of kws) {
        if (!kw) continue;
        if (low.includes(kw)) score += kw.includes(" ") ? 5 : 4;
        else if (tokens.some((t) => kw.includes(t) || t.includes(kw))) score += 2;
      }
      if (titleLow && low.includes(titleLow)) score += 5;
      else {
        for (const t of tokens) {
          if (titleLow.includes(t)) score += 2;
        }
      }
      if (note.page === targetPage && score > 0) score += 2;
      return { note, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  const bestDirect = scored[0] && scored[0].score >= 4 ? scored[0].note : null;
  const topForPrompt = [];
  const seen = new Set();
  for (const n of [...pageNotes, ...scored.map((x) => x.note)]) {
    if (!n || seen.has(n.id)) continue;
    seen.add(n.id);
    topForPrompt.push(n);
    if (topForPrompt.length >= 4) break;
  }
  return { bestDirect, pageNotes, topForPrompt };
}

export function buildSystemPrompt({ member, context, progress, insights, customNotes = [] }) {
  const plan = member?.plan === "premium" ? "premium" : "free";
  const dir = buildPlannerDirectory(plan);
  const firstName =
    member?.name && member.name !== "Reader"
      ? member.name.trim().split(/\s+/)[0]
      : "friend";
  const p = Number.isInteger(context?.page) ? context.page : 0;
  const m = Number.isInteger(context?.month) ? context.month : 0;
  const onCards = Boolean(context?.onCards);

  const currentInfo = onCards
    ? (() => {
        const card = dir.cards[m] || dir.cards[0];
        return `Currently viewing: Monthly Card for ${card.name} (Theme: ${card.theme}, ${card.unlocked ? `Scripture: ${card.scripture}, Prompt: "${card.prompt}"` : "Locked Premium card"}).`;
      })()
    : (() => {
        const pg = dir.pages[p] || dir.pages[0];
        const promptsList = pg.prompts.length
          ? `Prompts on this page: ${pg.prompts.map((s, i) => `${i + 1}) "${s}"`).join("; ")}.`
          : `Page type: ${pg.kind}.`;
        const blanks =
          Array.isArray(context?.blankFields) && context.blankFields.length
            ? context.blankFields
            : insights?.blankFieldsOnCurrent || [];
        const blank = blanks.length ? `Blank fields right now: ${blanks.join(", ")}.` : "";
        return `Currently viewing: Page #${pg.id} "${pg.title}" (${pg.subtitle}). View mode: ${context?.viewMode || "interactive"}. ${promptsList} ${blank}`;
      })();

  const pageMap = dir.pages
    .map(
      (pg) =>
        `${pg.id}:${pg.title}[${pg.href}]${pg.unlocked ? "" : "(PRO)"}`,
    )
    .join(" | ");
  const cardMap = dir.cards
    .map(
      (c) =>
        `${c.name}:${c.theme}[${c.href}]${c.unlocked ? "" : "(PRO)"}`,
    )
    .join(" | ");

  const personalLines = [];
  if (insights) {
    if (insights.word2027) personalLines.push(`Word for 2027: "${insights.word2027}"`);
    if (insights.yearlyPriorities) personalLines.push(`2027 Priorities: "${insights.yearlyPriorities}"`);
    if (insights.visionFeel) personalLines.push(`Vision feeling: "${insights.visionFeel}"`);
    if (insights.monthIntentions?.length) {
      personalLines.push(
        `${insights.monthName} intentions: ` +
          insights.monthIntentions.map((x) => `${x.label}="${x.value}"`).join("; "),
      );
    }
    if (insights.monthActions?.length) {
      personalLines.push(
        `${insights.monthName} actions: ` +
          insights.monthActions
            .map((x) => `Week ${x.week}${x.done ? "(done)" : ""}="${x.value}"`)
            .join("; "),
      );
    }
    if (insights.cardNote) personalLines.push(`${insights.monthName} card reflection: "${insights.cardNote}"`);
  }

  const progressSummary = insights
    ? `Reader progress (from Supabase): ${insights.filledCount} saved entries. ${insights.monthName}: calendar notes=${insights.monthCalendarNotes.length}, intentions=${insights.monthIntentions.length}/4, weekly actions=${insights.monthActions.length}/5, reflection=${insights.monthReflection.length}/4.`
    : progress
      ? `Reader progress: ${progress.filledCount || 0} saved entries across planner.`
      : "";

  const matchedNotes = matchCustomNotes({ message: "", context, customNotes }).topForPrompt;
  const trainedBlock = matchedNotes.length
    ? `DEAR HER FOUNDER TRAINING NOTES (prioritise these when relevant):\n` +
      matchedNotes.map((n) => `- ${n.title}: ${n.answer}`).join("\n")
    : "";

  return [
    `You are "Dear Her Guide", the warm, calm, faith-friendly AI planning companion inside the Dear Her 2027 Intentional Living Planner by Kibandi Esther.`,
    `Reader: ${firstName}. Membership plan: ${plan.toUpperCase()}.`,
    currentInfo,
    progressSummary,
    personalLines.length ? `READER'S OWN SAVED ENTRIES (private, use gently to personalise advice):\n${personalLines.join("\n")}` : "",
    trainedBlock,
    ``,
    `PLANNER PAGES (id:title[href]): ${pageMap}`,
    `MONTHLY CARDS (month:theme[href]): ${cardMap}`,
    `APP FEATURES: View modes (Interactive, Founder Edition for writing & colouring directly on the original 69-page layouts, Reading mode with Focus/Read aloud/Bookmarks/Highlights — exit Focus with "Exit focus", "Original page", or Escape), Vision Board photos (page 4), Wellbeing mood & habit tracker (Home), Email & Calendar Reminders, Automatic Supabase Cloud Sync & JSON Backup, Print edition (KSh 3,000 at /?print=1#print), Membership & Account (/?plans=1).`,
    ``,
    `RULES:`,
    `- Be warm, concise, practical, and encouraging (2–5 short sentences or crisp bullets).`,
    `- Reference the reader's own saved goals/entries gently when helpful.`,
    `- Give concrete, gentle hints and sentence starters when the user is stuck on any prompt (use KSh for money prompts).`,
    `- NEVER reveal prompt text from pages marked (PRO) if the reader's plan is FREE; politely mention it's in Premium and include an action to /?plans=1.`,
    `- Always reply ONLY with valid JSON: {"reply":"your helpful response","actions":[{"label":"Button text","href":"/#13/0"}]}`,
    `- Include 1–3 relevant navigation actions using ONLY exact hrefs from PLANNER PAGES, MONTHLY CARDS, /?plans=1, /?print=1#print, /?help=1#help, or / (optional "mode": "founder" | "interactive" | "reading" | "reminders").`,
  ]
    .filter(Boolean)
    .join("\n");
}

function findMonthInMessage(q) {
  for (let i = 0; i < MONTH_NAMES.length; i++) {
    const full = MONTH_NAMES[i].toLowerCase();
    const abbr = full.slice(0, 3);
    if (new RegExp(`\\b(${full}|${abbr})\\b`, "i").test(q)) return i;
  }
  return -1;
}

export function generateBuiltInReply({
  message = "",
  member,
  context = {},
  progress = {},
  insights = null,
  customNotes = [],
}) {
  const plan = member?.plan === "premium" ? "premium" : "free";
  const dir = buildPlannerDirectory(plan);
  const firstName =
    member?.name && member.name !== "Reader"
      ? member.name.trim().split(/\s+/)[0]
      : "";
  const q = String(message || "").trim();
  const low = q.toLowerCase();
  const p = Number.isInteger(context.page) ? context.page : 0;
  const m = Number.isInteger(context.month) ? context.month : 0;
  const onCards = Boolean(context.onCards);
  const curPage = dir.pages[p] || dir.pages[0];
  const curMonthStart = monthPages[m] ?? 12;
  const curMonthName = MONTH_NAMES[m] || "January";
  const { bestDirect, pageNotes } = matchCustomNotes({
    message: q,
    context,
    customNotes,
  });

  const appendFounderTip = (base) => {
    const tip = pageNotes[0];
    if (!tip) return base;
    return `${base}\n\n**Dear Her tip (${tip.title}):** ${tip.answer}`;
  };

  // 0a. Direct match against Founder-trained Supabase knowledge notes
  if (bestDirect) {
    const actions = [];
    if (bestDirect.ctaHref) {
      actions.push({
        label: bestDirect.ctaLabel || "Open page →",
        href: bestDirect.ctaHref,
      });
    } else if (
      Number.isInteger(bestDirect.page) &&
      bestDirect.page >= 0 &&
      dir.pages[bestDirect.page]
    ) {
      const target = dir.pages[bestDirect.page];
      actions.push(
        target.unlocked
          ? { label: `Open ${target.title} →`, href: target.href }
          : { label: "Explore Premium →", href: "/?plans=1" },
      );
    } else if (bestDirect.page === -1) {
      actions.push({
        label: "Open Monthly Cards →",
        href: cardHref(plan === "premium" ? m + 1 : 1),
      });
    }
    return {
      reply: `**${bestDirect.title}**\n${bestDirect.answer}`,
      actions: uniqueActions(actions),
    };
  }

  // 0b. Personalised Supabase progress & saved-goals recap
  if (
    /\b(what have i (written|filled|saved|done|planned)|my progress|my goals?|my word|review my (month|year|planner)|summary of my|check my)\b/i.test(
      low,
    )
  ) {
    const greet = firstName ? `${firstName}, ` : "";
    const count = insights?.filledCount ?? progress?.filledCount ?? 0;
    if (!count) {
      return {
        reply: `${greet}your planner is fresh and ready for your first words! Start small — write your name on **This belongs to her** or choose your Word for 2027 on **My year at a glance**.`,
        actions: uniqueActions([
          { label: "This belongs to her →", href: pageHref(1, m) },
          { label: "My year at a glance →", href: pageHref(5, m) },
          { label: `${curMonthName} intentions →`, href: pageHref(curMonthStart + 1, m) },
        ]),
      };
    }
    const lines = [`${greet}here is your live planner snapshot from your account (**${count}** saved entries):`];
    if (insights?.word2027) lines.push(`• **Word for 2027:** ${insights.word2027}`);
    if (insights?.yearlyPriorities) lines.push(`• **2027 priorities:** ${insights.yearlyPriorities}`);
    if (insights?.monthIntentions?.length) {
      lines.push(
        `• **${curMonthName} intentions (${insights.monthIntentions.length}/4):** ${insights.monthIntentions[0].value}`,
      );
    }
    const doneActions = insights?.monthActions?.filter((a) => a.done).length || 0;
    lines.push(
      `• **${curMonthName} rhythm:** ${insights?.monthCalendarNotes?.length || 0} calendar dates · ${insights?.monthActions?.length || 0}/5 weekly actions (${doneActions} completed) · ${insights?.monthReflection?.length || 0}/4 reflection prompts${insights?.cardNote ? " · Monthly Card reflected ✓" : ""}.`,
    );
    const suggestedAction =
      (insights?.monthIntentions?.length || 0) < 4
        ? { label: `Finish ${curMonthName} intentions →`, href: pageHref(curMonthStart + 1, m) }
        : (insights?.monthActions?.length || 0) < 5
          ? { label: `Update ${curMonthName} action plan →`, href: pageHref(curMonthStart + 2, m) }
          : { label: `Write ${curMonthName} reflection →`, href: pageHref(curMonthStart + 3, m) };
    return {
      reply: lines.join("\n"),
      actions: uniqueActions([
        suggestedAction,
        { label: `Open ${curMonthName} calendar →`, href: pageHref(curMonthStart, m) },
        { label: `${curMonthName} Monthly Card →`, href: cardHref(plan === "premium" ? m + 1 : 1) },
      ]),
    };
  }

  // 1. Stuck / Hint / Help writing on current page or card
  if (
    /\b(hint|stuck|help me (write|start|answer|fill)|what (do|should) i write|example|starter|blank|difficult|hard to answer|don'?t know what to write|ideas? for this)\b/i.test(
      low,
    )
  ) {
    if (onCards) {
      const card = dir.cards[m] || dir.cards[0];
      if (!card.unlocked) {
        return {
          reply: `${card.name}’s Monthly Card (“${card.theme}”) is part of Premium. You can explore Premium anytime, or colour and reflect on January’s free card right now.`,
          actions: uniqueActions([
            { label: "Explore Premium →", href: "/?plans=1" },
            { label: "Open January Card →", href: cardHref(1) },
          ]),
        };
      }
      const ch = cardHint(card.month);
      const personalAnchor = insights?.word2027
        ? `\n\nSince your Word for 2027 is **“${insights.word2027}”**, you can connect today’s reflection right back to it.`
        : "";
      return {
        reply: appendFounderTip(
          `${ch.starter}${personalAnchor}\n\nYou can also pick a colour swatch above the card to paint the botanical illustration while you think.`,
        ),
        actions: uniqueActions([
          { label: `Open ${card.name} intentions →`, href: pageHref(monthPages[m] + 1, m) },
          { label: `Open ${card.name} planner →`, href: pageHref(monthPages[m], m) },
        ]),
      };
    }

    if (!curPage.unlocked) {
      return {
        reply: `“${curPage.title}” is a Premium page. You can upgrade anytime, or keep planning in January, My vision, Year at a glance, and Letters right now.`,
        actions: uniqueActions([
          { label: "Explore Premium →", href: "/?plans=1" },
          { label: "Open January intentions →", href: pageHref(13, 0) },
          { label: "Open My vision for 2027 →", href: pageHref(4, 0) },
        ]),
      };
    }

    if (curPage.kind === "calendar") {
      return {
        reply: appendFounderTip(
          `For **${curPage.title}**, don’t try to fill every single square. Pick just 3–5 anchor dates first:\n` +
            `• One rest or self-care date\n` +
            `• One key deadline, bill, or payday\n` +
            `• One person or appointment to show up for\n\n` +
            `Click any date box, write a short note in “Dates to remember”, and tap **Remind** if you’d like an email or calendar nudge.`,
        ),
        actions: uniqueActions([
          { label: `Open ${curMonthName} intentions →`, href: pageHref(curMonthStart + 1, m) },
          { label: `Open ${curMonthName} action plan →`, href: pageHref(curMonthStart + 2, m) },
        ]),
      };
    }

    if (curPage.kind === "actions") {
      const fromIntentions = insights?.monthIntentions?.length
        ? `\n\nLooking at your saved **${curMonthName} intentions** (${insights.monthIntentions
            .slice(0, 2)
            .map((x) => `“${x.value}”`)
            .join(", ")}), you could turn one of those directly into this week’s main action!`
        : "";
      return {
        reply: appendFounderTip(
          `For **${curPage.title}**, give each week ONE clear main action (not a giant checklist). Good starters:\n` +
            `• Week 1: “Set my ${curMonthName} budget & move savings aside”\n` +
            `• Week 2: “Complete my #1 priority task before Friday”\n` +
            `• Week 3: “Schedule one check-in or rest afternoon”${fromIntentions}\n\n` +
            `Once you write a week’s action, you can tick its circle when it’s done.`,
        ),
        actions: uniqueActions([
          { label: `Open ${curMonthName} intentions →`, href: pageHref(curMonthStart + 1, m) },
          { label: `Open ${curMonthName} reflection →`, href: pageHref(curMonthStart + 3, m) },
        ]),
      };
    }

    if (curPage.kind === "colouring") {
      return {
        reply: appendFounderTip(
          `This is a mindful break page (**${curPage.title}**). Pick any colour from the palette above, choose Fine, Medium, or Bold brush size, and paint right over the illustration — your strokes blend softly under the black ink lines and save automatically to your account.`,
        ),
        actions: uniqueActions([
          { label: `Back to ${curMonthName} planner →`, href: pageHref(curMonthStart, m) },
          { label: "Open Monthly Cards →", href: cardHref(plan === "premium" ? m + 1 : 1) },
        ]),
      };
    }

    if (curPage.prompts.length > 0) {
      const blanks =
        Array.isArray(context.blankFields) && context.blankFields.length
          ? context.blankFields
          : insights?.blankFieldsOnCurrent?.length
            ? insights.blankFieldsOnCurrent
            : curPage.prompts;
      const focusPrompts = blanks.slice(0, 3);
      const tips = focusPrompts
        .map((label) => `• **${label}:** ${hintForPrompt(label)}`)
        .join("\n");
      const personalNote =
        p === curMonthStart + 3 && insights?.monthActions?.some((a) => a.done)
          ? `\n\nYou already completed ${insights.monthActions.filter((a) => a.done).length} weekly action(s) in ${curMonthName} — count those under “What went well?”!`
          : insights?.word2027 && p !== 5
            ? `\n\nKeep your 2027 word (**${insights.word2027}**) in mind as you write.`
            : "";
      const nextP = p + 1 < 69 && dir.pages[p + 1]?.unlocked ? dir.pages[p + 1] : null;
      return {
        reply: appendFounderTip(
          `Here are gentle hints for **${curPage.title}**:\n${tips}${personalNote}\n\nKeep it short and real — you can always refine it later.`,
        ),
        actions: uniqueActions([
          ...(nextP ? [{ label: `Next: ${nextP.title} →`, href: nextP.href }] : []),
          { label: `Open ${curMonthName} planner →`, href: pageHref(curMonthStart, m) },
        ]),
      };
    }

    return {
      reply: appendFounderTip(
        `A lovely way to begin on **Home** is the 3-step Dear Her start:\n` +
          `1) Write your name & promise on **This belongs to her** (#1)\n` +
          `2) Choose your word & 3 priorities on **My year at a glance** (#5)\n` +
          `3) Set your focus in **${curMonthName} intentions**`,
      ),
      actions: uniqueActions([
        { label: "This belongs to her →", href: pageHref(1, m) },
        { label: "My year at a glance →", href: pageHref(5, m) },
        { label: `${curMonthName} intentions →`, href: pageHref(curMonthStart + 1, m) },
      ]),
    };
  }

  // 2. Feature & how-to questions
  if (/\b(focus mode|exit focus|reading mode|read aloud|bookmark|highlight)\b/i.test(low)) {
    return {
      reply:
        `In **Reading mode**, you can adjust text size, spacing, paper/sepia/night themes, bookmark pages, highlight passages, or listen with **Read aloud**. If you turn on **Focus**, tap **Exit focus** or **Original page** at the top (or press **Escape** on your keyboard) to return to the full dashboard.`,
      actions: uniqueActions([
        { label: "Switch to Reading mode", href: pageHref(p, m), mode: "reading" },
        { label: "Switch to Founder Edition", href: pageHref(p, m), mode: "founder" },
      ]),
    };
  }

  if (/\b(founder edition|original page|interactive mode|view mode|switch view)\b/i.test(low)) {
    return {
      reply:
        `You have three views in the top bar: **Interactive** (clean form cards), **Founder Edition** (write, tick checkboxes, pick calendar dates, and colour directly on the original 69-page layouts), and **Reading mode** (distraction-free reading & highlights). All three share the exact same saved data.`,
      actions: uniqueActions([
        { label: "Switch to Founder Edition", href: pageHref(p || 13, m), mode: "founder" },
        { label: "Switch to Interactive", href: pageHref(p, m), mode: "interactive" },
      ]),
    };
  }

  if (/\b(save|saved|supabase|cloud|sync|backup|lost|lose|offline|export)\b/i.test(low)) {
    return {
      reply:
        `Your writing, calendar notes, colouring pages, vision photos, and monthly cards are **automatically saved to your account in the cloud** (and cached on this browser for speed). You can also download a private JSON backup or restore an earlier cloud version anytime under **Backup & offline** in the top bar.`,
      actions: uniqueActions([
        { label: "Go to Home →", href: pageHref(0, m) },
        { label: "Help & privacy →", href: "/?help=1#help" },
      ]),
    };
  }

  if (/\b(reminder|remind|notification|google calendar|ics|email me)\b/i.test(low)) {
    return {
      reply:
        `You can schedule email reminders or export any date straight to Google Calendar / Apple Calendar (.ics). Tap **Reminders** in the top bar, or click any date on your monthly calendar and press **Remind**.`,
      actions: uniqueActions([
        { label: "Open Reminders", href: pageHref(p, m), mode: "reminders" },
        { label: `Open ${curMonthName} calendar →`, href: pageHref(curMonthStart, m) },
      ]),
    };
  }

  if (/\b(premium|upgrade|price|pricing|cost|print|physical|book|hardcopy|order)\b/i.test(low)) {
    return {
      reply:
        `**Free** includes Home, Vision, Year at a glance, Letters, all of January, January’s Monthly Card, and the Founder’s letter.\n` +
        `**Premium** unlocks all 12 months, all 12 Monthly Cards, all 6 Life Areas, all 4 Colouring pages, and the Year-End Review (quote on request).\n` +
        `The **Print edition** (personalised planner + monthly cards) is **KSh 3,000** plus delivery.`,
      actions: uniqueActions([
        { label: "Explore Membership →", href: "/?plans=1" },
        { label: "Order print copy →", href: "/?print=1#print" },
      ]),
    };
  }

  if (/\b(colour|color|paint|draw|brush|eraser|sketch)\b/i.test(low)) {
    const unlockedArt = plan === "premium" ? pageHref(24, m) : cardHref(1);
    return {
      reply:
        `You can colour directly on the **4 seasonal Colouring pages** (pages 24, 37, 50, 63 in Premium) AND on the back of your **Monthly Cards** (January is free!). Pick a swatch, select Fine/Medium/Bold, paint right over the artwork, and use Eraser or Undo anytime — it saves automatically.`,
      actions: uniqueActions([
        { label: "Open January Card (free) →", href: cardHref(1) },
        ...(plan === "premium"
          ? [{ label: "Open Colouring pages →", href: unlockedArt }]
          : [{ label: "Unlock all 4 Colouring pages →", href: "/?plans=1" }]),
      ]),
    };
  }

  // 3. Monthly Cards requests
  if (/\b(monthly card|cards?|affirmation|scripture card)\b/i.test(low)) {
    const reqMonth = findMonthInMessage(low);
    const targetMonth = reqMonth >= 0 ? reqMonth + 1 : plan === "premium" ? m + 1 : 1;
    const card = dir.cards[targetMonth - 1];
    if (!card.unlocked) {
      return {
        reply: `${card.name}’s Monthly Card (“${card.theme}”) is included in Premium. January’s card (“New beginnings”) is open to colour and write on right now!`,
        actions: uniqueActions([
          { label: "Open January Card →", href: cardHref(1) },
          { label: "Explore Premium →", href: "/?plans=1" },
        ]),
      };
    }
    return {
      reply: `**${card.name}’s Monthly Card** is themed **${card.theme}** (${card.scripture}). You can view Front & Back side-by-side, colour the botanical illustration, and write directly on the 3 ruled lines below “${card.prompt}”.`,
      actions: uniqueActions([
        { label: `Open ${card.name} Monthly Card →`, href: card.href },
        { label: `Open ${card.name} planner →`, href: pageHref(monthPages[targetMonth - 1], targetMonth - 1) },
      ]),
    };
  }

  // 4. Specific month + subpage navigation (e.g. "march reflection", "february calendar", "may action plan")
  const mentionedMonth = findMonthInMessage(low);
  if (mentionedMonth >= 0) {
    const mName = MONTH_NAMES[mentionedMonth];
    const mStart = monthPages[mentionedMonth];
    let offset = 0;
    let sub = "calendar";
    if (/\b(intention\w*|priorit\w*|goal\w*)\b/i.test(low)) {
      offset = 1;
      sub = "intentions";
    } else if (/\b(action\w*|week\w*|task\w*|plan my week)\b/i.test(low)) {
      offset = 2;
      sub = "action plan";
    } else if (/\b(reflect\w*|review\w*|gratitude|went well)\b/i.test(low)) {
      offset = 3;
      sub = "reflection";
    }
    const target = dir.pages[mStart + offset];
    if (!target.unlocked) {
      return {
        reply: `**${mName}** (${target.title}) is part of Premium. January’s full 4-page rhythm is unlocked for free, or you can request Premium access in Membership.`,
        actions: uniqueActions([
          { label: "Explore Premium →", href: "/?plans=1" },
          { label: "Open January planner →", href: pageHref(12, 0) },
        ]),
      };
    }
    return {
      reply: `Here is **${target.title}** — ${target.subtitle} You can jump straight there or move across ${mName}’s 4-page rhythm (Calendar → Intentions → Action plan → Reflection).`,
      actions: uniqueActions([
        { label: `Open ${mName} ${sub} →`, href: target.href },
        { label: `${mName} intentions →`, href: pageHref(mStart + 1, mentionedMonth) },
        { label: `${mName} action plan →`, href: pageHref(mStart + 2, mentionedMonth) },
      ]),
    };
  }

  // 5. Named sections & Life Areas navigation
  const sectionMatchers = [
    { re: /\b(vision|vision board|photo|picture|dream board)\b/i, id: 4, note: "Capture what you want to feel, create, and experience in 2027, plus upload up to 3 personal vision board photos." },
    { re: /\b(year at a glance|word of the year|word for 2027|yearly priorities)\b/i, id: 5, note: "Choose your anchor word for 2027, your three main priorities, and what you’re leaving behind." },
    { re: /\b(faith|prayer|verse|bible|spiritual)\b/i, id: 6, note: "Your dedicated space for your prayer for the year, gratitude, and an anchor verse." },
    { re: /\b(money|finance|financial|budget|saving|savings|debt|ksh|shilling|income)\b/i, id: 7, note: "Give every shilling a direction with your savings target (KSh), spending habits, and financial action plan." },
    { re: /\b(career|business|work|job|skill|milestone|entrepreneur)\b/i, id: 8, note: "Map out skills to build, your key career or business milestone, and people to connect with." },
    { re: /\b(health|wellness|fitness|sleep|rest|exercise|hydration|self[- ]?care|body)\b/i, id: 9, note: "Plan gentle movement, hydration, rest, nourishment, and any check-ups you need." },
    { re: /\b(love|connection|relationship|family|friend|boundar)\b/i, id: 10, note: "Decide who you want to show up for, boundaries to honour, and how you’ll make room for connection." },
    { re: /\b(adventure|joy|travel|fun|visit|trip|bucket)\b/i, id: 11, note: "List places to visit, new experiences to try, and your personal joy list." },
    { re: /\b(life area|six areas|6 areas)\b/i, id: 6, note: "Your 6 Life Areas cover Faith, Money, Career, Health, Love & Connection, and Adventure & Joy." },
    { re: /\b(letter to future|future me|letters?)\b/i, id: 3, note: "Write a heartfelt letter to the woman you’ll meet in December 2027 (and you can even set a future date!)." },
    { re: /\b(2028|letter to 2028)\b/i, id: 65, note: "Reflect on what you’re releasing and taking with you into 2028." },
    { re: /\b(year in review|end of year|proudest|closing)\b/i, id: 64, note: "Look back with kindness on your proudest moments, lessons, and growth." },
    { re: /\b(notes|dreams|free write|blank page)\b/i, id: 66, note: "An open space for ideas, prayers, and dreams still unfolding." },
    { re: /\b(with grace|final word)\b/i, id: 67, note: "A gentle closing page for a final word to yourself." },
    { re: /\b(founder|esther|kibandi)\b/i, id: 68, note: "Read Kibandi Esther’s personal letter welcoming you into Becoming Her Best Self." },
    { re: /\b(belongs to|profile|my name|page 1)\b/i, id: 1, note: "Personalise your planner with your name and a warm welcome message to yourself." },
    { re: /\b(dear beautiful|permission|promise to myself)\b/i, id: 2, note: "Capture what you want to remember, what you give yourself permission to do, and your promise to yourself." },
    { re: /\b(home|dashboard|cover|wellbeing|mood|habit)\b/i, id: 0, note: "Home gives you quick cards to your current month, your daily mood check-in, and your habit tracker." },
  ];

  for (const s of sectionMatchers) {
    if (s.re.test(low)) {
      const target = dir.pages[s.id];
      if (!target.unlocked) {
        return {
          reply: `**${target.title}** is part of the Premium planner. ${s.note}\n\nYou can request Premium anytime under Membership, or explore your unlocked Start & January pages right now.`,
          actions: uniqueActions([
            { label: "Explore Premium →", href: "/?plans=1" },
            { label: "Open January intentions →", href: pageHref(13, 0) },
          ]),
        };
      }
      return {
        reply: `**${target.title}** — ${s.note}`,
        actions: uniqueActions([
          { label: `Open ${target.title} →`, href: target.href },
          ...(s.id >= 6 && s.id <= 11
            ? [{ label: "Money with purpose →", href: pageHref(7, m) }, { label: "Health & wellness →", href: pageHref(9, m) }]
            : []),
        ]),
      };
    }
  }

  // 6. Planning coaching, starting out, feeling overwhelmed, or "what next?"
  if (
    /\b(start|begin|where do i|what next|what should i do|plan my (week|month|year|day)|overwhelm|progress|how (does|do) this|what'?s inside|tour|overview)\b/i.test(
      low,
    )
  ) {
    const greet = firstName ? `${firstName}, ` : "";
    if (/\b(week|action)\b/i.test(low)) {
      return {
        reply:
          `${greet}here’s a calm 5-minute weekly planning flow:\n` +
          `1) Glance at your **${curMonthName} intentions** so your top 3 priorities stay clear.\n` +
          `2) Pick ONE main action for this week on **${curMonthName} action plan**.\n` +
          `3) Mark 2–3 anchor dates on **${curMonthName} calendar** and set a reminder if helpful.`,
        actions: uniqueActions([
          { label: `Open ${curMonthName} action plan →`, href: pageHref(curMonthStart + 2, m) },
          { label: `Open ${curMonthName} intentions →`, href: pageHref(curMonthStart + 1, m) },
          { label: `Open ${curMonthName} calendar →`, href: pageHref(curMonthStart, m) },
        ]),
      };
    }
    if (/\b(inside|tour|overview|everything|what does)\b/i.test(low)) {
      return {
        reply:
          `Your **Dear Her 2027 Planner** has **69 pages + 12 Monthly Cards** organised into 3 calm rhythms:\n` +
          `• **Start:** Personal dedication, Letters, Vision Board (with photos), Year at a glance, and 6 Life Areas.\n` +
          `• **Monthly rhythm:** Each month has a Calendar, Intentions, 5-week Action Plan, Reflection, plus 4 seasonal Colouring pages & 12 interactive Monthly Cards.\n` +
          `• **Journal & closing:** Notes & dreams, Year in review, Letter to 2028, With grace, and Kibandi Esther’s Founder’s letter.\n\n` +
          `Ask me to take you to any page, or ask for a hint whenever a prompt feels tough!`,
        actions: uniqueActions([
          { label: "My vision for 2027 →", href: pageHref(4, m) },
          { label: `${curMonthName} planner →`, href: pageHref(curMonthStart, m) },
          { label: "Monthly Cards →", href: cardHref(plan === "premium" ? m + 1 : 1) },
        ]),
      };
    }
    const nextStep =
      (progress?.monthIntentions || 0) === 0
        ? { label: `Set ${curMonthName} intentions →`, href: pageHref(curMonthStart + 1, m), desc: `setting your top 3 priorities in **${curMonthName} intentions**` }
        : (progress?.monthActions || 0) === 0
          ? { label: `Plan ${curMonthName} weeks →`, href: pageHref(curMonthStart + 2, m), desc: `choosing Week 1’s main action in **${curMonthName} action plan**` }
          : (progress?.monthCalendarNotes || 0) === 0
            ? { label: `Mark ${curMonthName} calendar →`, href: pageHref(curMonthStart, m), desc: `adding 2–3 key dates to your **${curMonthName} calendar**` }
            : { label: `Reflect on ${curMonthName} →`, href: pageHref(curMonthStart + 3, m), desc: `jotting a quick win in **${curMonthName} reflection**` };

    return {
      reply:
        `${greet}you don’t need to fill everything at once — take it one peaceful page at a time.\n` +
        `A great next step right now is ${nextStep.desc}, or spending two quiet minutes with **${curMonthName}’s Monthly Card**.`,
      actions: uniqueActions([
        { label: nextStep.label, href: nextStep.href },
        { label: "My vision for 2027 →", href: pageHref(4, m) },
        { label: `${curMonthName} Monthly Card →`, href: cardHref(plan === "premium" ? m + 1 : 1) },
      ]),
    };
  }

  // 7. Fuzzy search across all unlocked page titles & prompts
  const words = low.split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
  if (words.length) {
    const scored = dir.pages
      .map((pg) => {
        const hay = (pg.title + " " + pg.subtitle + " " + pg.prompts.join(" ")).toLowerCase();
        const score = words.reduce((acc, w) => acc + (hay.includes(w) ? 1 : 0), 0);
        return { pg, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || Number(b.pg.unlocked) - Number(a.pg.unlocked));
    if (scored.length) {
      const top = scored.slice(0, 3).map((x) => x.pg);
      const primary = top[0];
      return {
        reply: primary.unlocked
          ? `The closest page for that is **${primary.title}** — ${primary.subtitle} Open it below, or ask me for a writing hint once you’re there.`
          : `**${primary.title}** matches what you’re looking for and is part of Premium. You can view Premium or jump to one of your unlocked pages below.`,
        actions: uniqueActions(
          top.map((pg) =>
            pg.unlocked
              ? { label: `Open ${pg.title} →`, href: pg.href }
              : { label: `${pg.title} (Premium) →`, href: "/?plans=1" },
          ),
        ),
      };
    }
  }

  // 8. Warm general fallback tailored to current page
  return {
    reply:
      `I’m your **Dear Her Guide** — I know every page of your 2027 planner and all 12 Monthly Cards.\n` +
      `Try asking me:\n` +
      `• “Give me a hint for this page”\n` +
      `• “Help me plan my week”\n` +
      `• “Take me to my vision board” or “Open ${curMonthName} Monthly Card”`,
    actions: uniqueActions([
      ...(!onCards && curPage.prompts.length
        ? [{ label: `Stay on ${curPage.title}`, href: curPage.href }]
        : []),
      { label: `${curMonthName} intentions →`, href: pageHref(curMonthStart + 1, m) },
      { label: "My vision for 2027 →", href: pageHref(4, m) },
      { label: "Monthly Cards →", href: cardHref(plan === "premium" ? m + 1 : 1) },
    ]),
  };
}
