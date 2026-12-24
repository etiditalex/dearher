import founder from "./founder.json" with { type: "json" };
import book from "./book.json" with { type: "json" };

export const pageNumber = id => founder.order.indexOf(id) + 1;

export function reference(pages) {
  return founder.order.map((id, index) => {
    const pg = pages[id];
    const title = (index + 1) + ". " + pg.title;
    if (!pg.unlocked) return title + " (PRO)";
    let details = pg.prompts.map((label, i) => (i+1) + ") " + label).join(" | ");
    if (pg.kind === "calendar") details = "Dates to remember, days 1-" + book[id].at(-2);
    if (pg.kind === "colouring") details = "Colouring canvas, no text fields";
    if (id === 0 || id === 68) details = "Read only. " + book[id].slice(2).join(" ");
    return title + " [" + pg.href + "] " + pg.subtitle + " " + details;
  }).join("\n");
}

const starters = {
  1: ["[My name]", "[Name of the person who gave me this planner]", "May these pages remind me to make time for the things I love."],
  2: ["I can begin again without waiting for a perfect Monday.", "I give myself permission to rest before I feel exhausted.", "I promise to speak to myself as kindly as I speak to a friend."],
  3: ["Dear future me, I hope you remember how much courage it took to begin.", "I hope you have learned to trust your own pace.", "With love, [my name]"],
  4: ["I want to feel calm when I look at my week.", "I want to create a home where my family feels welcome.", "I want to experience the joy of exploring a new place."],
  5: ["Consistency", "Protect my mornings, build my savings and stay connected to family.", "I am leaving behind the habit of saying yes before checking my time."],
  6: ["Lord, give me wisdom to choose what matters and courage to follow through. Amen.", "I am grateful for another day to learn and grow.", "My worth is greater than what I achieve today."],
  7: ["I will save KSh 2,000 each month towards KSh 24,000 by December.", "I will wait a day before making an unplanned purchase.", "Every Friday I will review my spending and check my savings balance."],
  8: ["I will practise public speaking by giving one short presentation each month.", "By June I will have a portfolio of three projects I am proud of.", "This month I will invite a mentor to discuss my next career step."],
  9: ["I will take a short walk after lunch and keep water at my desk.", "I will put my phone away half an hour before bed.", "I will check which appointments are due and book time for them."],
  10: ["I want to make more time for the friends who listen without judging.", "I will ask for time to think before agreeing to a favour.", "I will call someone I love every Sunday afternoon."],
  11: ["I want to visit a place near home that I have never explored.", "I will try a new recipe with a friend.", "Sunrise walks, dancing in my kitchen and long conversations."],
  64: ["I am proud of [moment] because I kept going even when it felt unfamiliar.", "I learned that [lesson] matters more to me than I realised.", "I can see my growth in the way I handled [situation]."],
  65: ["I am releasing the pressure to have everything figured out.", "I am taking my faith and the courage to ask for help into 2028.", "Dear future me, keep choosing what gives your life meaning."],
  66: ["One dream I keep coming back to is [dream]. This week I will give it an hour of my time."],
  67: ["I am proud of the woman I am becoming, even on the days when progress feels quiet."],
};

export function starter(pg, i) {
  if (starters[pg.id]) return starters[pg.id][i];
  if (pg.kind === "actions") return [
    "I will choose one goal and block 20 minutes to begin.",
    "I will repeat the first step twice and record what worked.",
    "I will remove one obstacle and ask for support where I need it.",
    "I will compare my progress with my original goal.",
    "I will celebrate one win and choose what to continue next month."
  ][i];
  if (pg.title.endsWith("intentions")) return [
    "This month I will protect time for prayer, save on payday and call home every Sunday.",
    "I will move KSh 2,000 into savings on payday and record the transfer.",
    "I will keep one evening each week free for rest.",
    "Lord, help me make patient choices and notice the good in each day. Amen."
  ][i];
  if (pg.title.endsWith("reflection")) return [
    "This month I made progress on [goal] by [specific step].",
    "I found [challenge] difficult. It taught me to ask for help sooner.",
    "I am grateful for [person] because [small act of kindness] made my day easier.",
    "Next month I will keep [habit] and make time for it every week."
  ][i];
}

export function focusFor(pages, context, message) {
  if (context.onCards) return {};
  const q = message.toLowerCase();
  const n = q.match(/\b(?:page|pg\.?|ukurasa)\s*#?\s*(\d+)\b/);
  const named = pages.find(pg => q.includes(pg.title.toLowerCase()));
  const current = pages[context.page ?? 0];
  const pg = Number.isInteger(context.draftField) ? current : n ? pages[founder.order[Number(n[1])-1]] : named || current;
  if (!pg) return {invalid:true};
  const field = q.match(/\b(?:field|prompt|question|box|week|section)\s*#?\s*(\d+)\b/);
  const ordinal = q.match(/\b(first|second|third|fourth|fifth)\s+(?:field|prompt|question|box|week|section)\b/);
  const index = field ? Number(field[1])-1 : ordinal ? ["first","second","third","fourth","fifth"].indexOf(ordinal[1]) : null;
  const selected = pg === current && Number.isInteger(context.draftField) && !!pg.prompts[context.draftField];
  const exact = pg.prompts.findIndex(label=>q.includes(label.toLowerCase()));
  const words = q.match(/[a-z]{4,}/g)?.filter(w => !["what","this","that","with","from","will","have","want","write","page","help","week","month","year","plan","next","about"].includes(w)) || [];
  const matches = pg.prompts.map((label,i) => ({i, score:words.filter(w => label.toLowerCase().includes(w)).length})).sort((a,b)=>b.score-a.score);
  const matched = matches[0]?.score > (matches[1]?.score || 0) ? matches[0].i : -1;
  const blank = pg.prompts.findIndex(label=>context.blankFields?.includes(label));
  const i = selected ? context.draftField : index ?? (exact >= 0 ? exact : matched >= 0 ? matched : Math.max(0, blank));
  return {pg, i, selected, numbered:!!n, specified:index !== null || exact >= 0, matched:matched >= 0};
}

export function pageAnswer(pages, context, message) {
  const {pg,i,selected,numbered,specified,matched,invalid} = focusFor(pages,context,message);
  if (invalid) return {reply:"The Founder Edition has pages 1 to 69. Which page do you mean?",actions:[]};
  if (!pg) return null;
  const q = message.trim().toLowerCase();
  if (!selected && /(?:draft|write).*letter.*future (?:self|me)/.test(q)) return null;
  const writing = selected || /\b(write|draft|compose|fill in|niandikie|answer question)\b/.test(q) && !/\b(how do i|where do i|how to|how can i|don't write|do not write)\b/.test(q);
  if (!pg.unlocked && (numbered || selected || specified || writing)) return {reply:pg.title+" is in Premium.",actions:[{label:"View membership",href:"/?plans=1"}]};
  if (!pg.unlocked) return null;
  const title = "Page "+pageNumber(pg.id)+" - **"+pg.title+"**";
  const actions = pg.id === context.page ? [] : [{label:"Open "+pg.title,href:pg.href}];
  if (specified && !pg.prompts[i] && pg.prompts.length) return {reply:title+" has "+pg.prompts.length+" fields. Which one would you like?",actions};
  if (writing && !selected && /(?:4|four)[ -]?week/.test(q) && !/goal|save|study|exercise|workout|business/.test(q)) {
    return {reply:"What goal should the four weeks build towards? For example, finishing a book or preparing for a presentation.",actions:[]};
  }
  if (writing && (!selected || /prayer|affirmation/.test(pg.prompts[i]?.toLowerCase()))) {
    const topic = q.match(/(?:about|for|on) (?:my )?([a-z ]{2,65})[.!?]*$/)?.[1];
    const subject = topic && !/^(me|this|the|page|myself)\b/.test(topic) ? topic : "";
    if (/\baffirmation\b/.test(q)) return {reply:subject ? "I can nurture my " + subject + " with patience, courage and one small choice today." : "I trust my pace. I can start small today and still build a life I am proud of.",actions:[]};
    if (/\bprayer\b/.test(q) && subject) return {reply:subject === "family" ? "Lord, protect my family. Help us listen patiently, forgive quickly and make time for one another. Amen." : "Lord, I bring my " + subject + " to You. Give me wisdom for the next step and peace about what I cannot control. Amen.",actions:[]};
  }
  if (writing && pg.prompts[i] && (selected || specified || matched || numbered || /starter answer|this page|this field/.test(q))) {
    const sample = starter(pg,i);
    if (sample) return {reply:sample, actions};
  }
  if (pg.id === 68 && /verse|scripture|habakkuk/.test(q)) return {reply:"Esther refers to Habakkuk 2:2 as a reminder to write your vision clearly.",actions};
  if (pg.id === 68 && /saying|meaning|main message|summary|summarise|summarize/.test(q)) return {reply:"Esther shares how uncertainty led her to start Dear Her. She invites you to put your vision on paper, pray and reflect without judging yourself. You can grow without having every answer today.",actions};
  if (numbered || (specified && /field|prompt|question|box/.test(q)) || /^(what is|what's|explain|summarize|summarise) (on )?this page/.test(q)) {
    const details = specified && pg.prompts[i] ? pg.prompts[i] + "\n\nExample: " + starter(pg,i) :
      pg.id === 68 ? "Esther invites you to pray, write down your vision and reflect without judging yourself." :
      pg.kind === "calendar" ? "Mark important dates from 1 to "+book[pg.id].at(-2)+"." :
      pg.kind === "colouring" ? "Use the colouring canvas. There are no written prompts here." :
      pg.prompts.map((s,j)=>(j+1)+". "+s).join("\n");
    return {reply:[title,pg.subtitle,details].filter(Boolean).join("\n"),actions};
  }
  return null;
}
