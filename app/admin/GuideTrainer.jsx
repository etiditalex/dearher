import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { staff } from "./staff.mjs";
import { deleteGuideNote, guideNotes, saveGuideNote } from "../vault.mjs";
import { detectAIProvider } from "../ai-provider.mjs";
import book from "../book.json";

async function addNote(form) {
  "use server";
  const actor = await staff((await cookies()).get("dh_staff")?.value);
  if (!actor) redirect("/admin");
  const res = await saveGuideNote(
    {
      id: form.get("id"),
      title: form.get("title"),
      keywords: form.get("keywords"),
      page: form.get("page"),
      answer: form.get("answer"),
      ctaLabel: form.get("ctaLabel"),
      ctaHref: form.get("ctaHref"),
    },
    actor,
  ).catch(() => ({ error: "Unable to save training note." }));
  redirect(
    "/admin?guide=1&notice=" + (res?.ok ? "saved" : "error"),
  );
}

async function removeNote(form) {
  "use server";
  const actor = await staff((await cookies()).get("dh_staff")?.value);
  if (!actor) redirect("/admin");
  const ok = await deleteGuideNote(form.get("id"), actor).catch(() => false);
  redirect("/admin?guide=1&notice=" + (ok ? "deleted" : "error"));
}

const when = (t) =>
  new Date(t).toLocaleString("en-KE", { timeZone: "Africa/Nairobi" });

const pageLabel = (p) => {
  if (p === -1) return "Monthly Cards";
  if (Number.isInteger(p) && p >= 0 && p < book.length) {
    return `#${p} ${p === 0 ? "Home / Cover" : book[p][0]}`;
  }
  return "General (all pages)";
};

export default async function GuideTrainer({ notice }) {
  const doc = await guideNotes().catch(() => null);
  const items = doc?.items || [];
  const aiProvider = detectAIProvider();

  return (
    <div className="dhInbox">
      <section>
        <div className="dhHead">
          <h2>Train Dear Her Guide</h2>
          <small className="dhBadge">
            {aiProvider
              ? `Live ML: ${aiProvider.label} (${aiProvider.model})`
              : "Built-in Guide mode"}
          </small>
        </div>
        <p>
          Teach the in-planner Guide custom Dear Her coaching tips, devotionals,
          FAQs, or page-specific hints ({items.length}{" "}
          {items.length === 1 ? "note" : "notes"} saved in Supabase).{" "}
          {aiProvider ? (
            <>
              Live natural-language ML is active via{" "}
              <strong>{aiProvider.label}</strong> (<code>{aiProvider.model}</code>
              ) — your notes below are automatically woven into its coaching.
            </>
          ) : (
            <>
              For full conversational ML responses, add a free{" "}
              <code>GROQ_API_KEY</code> or <code>GEMINI_API_KEY</code> (or{" "}
              <code>OPENAI_API_KEY</code> / <code>ANTHROPIC_API_KEY</code>) in
              Vercel Environment Variables and redeploy.
            </>
          )}
        </p>
        {notice && (
          <p role="status" className="dhNotice">
            {notice === "saved"
              ? "Training note saved to Supabase."
              : notice === "deleted"
                ? "Training note removed."
                : "Could not save training note. Check that title and guidance text are filled."}
          </p>
        )}

        <form action={addNote} className="dhGuideTrainForm">
          <label>
            Topic / Title
            <input
              name="title"
              type="text"
              required
              maxLength={120}
              placeholder="e.g., M-Pesa savings habit, Choosing a word for 2027, Print delivery…"
            />
          </label>
          <div className="dhTrainRow">
            <label>
              Trigger keywords (comma-separated)
              <input
                name="keywords"
                type="text"
                maxLength={240}
                placeholder="e.g., mpesa, savings, budget, salary"
              />
            </label>
            <label>
              Linked planner page (optional)
              <select name="page" defaultValue="">
                <option value="">General (all pages)</option>
                <option value="-1">Monthly Cards</option>
                {book.map((pg, i) => (
                  <option key={i} value={i}>
                    #{i} · {i === 0 ? "Home / Cover" : pg[0]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Guidance / Answer shown by Dear Her Guide
            <textarea
              name="answer"
              rows={4}
              required
              maxLength={1800}
              placeholder="Write warm, practical Dear Her advice or a prompt starter…"
            />
          </label>
          <div className="dhTrainRow">
            <label>
              Optional button label
              <input
                name="ctaLabel"
                type="text"
                maxLength={50}
                placeholder="e.g., Open Money with purpose →"
              />
            </label>
            <label>
              Optional button link (internal route)
              <input
                name="ctaHref"
                type="text"
                maxLength={60}
                placeholder="e.g., /#7/0 or /cards?month=1 or /?print=1#print"
              />
            </label>
          </div>
          <button type="submit">Save training note</button>
        </form>
      </section>

      {!doc ? (
        <section>
          <p role="alert">Unable to load training notes. Refresh to retry.</p>
        </section>
      ) : items.length === 0 ? (
        <section>
          <p>
            No custom training notes yet. The Guide already knows all 69 pages
            and 12 Monthly Cards — add your first custom Founder note above
            anytime.
          </p>
        </section>
      ) : (
        items.map((item) => (
          <section key={item.id} className="dhTicket">
            <div className="dhHead">
              <small className="dhMeta">
                {pageLabel(item.page)} · Updated {when(item.updatedAt)} by{" "}
                {item.actor}
              </small>
              <span className="dhBadge">
                {item.keywords?.length
                  ? item.keywords.join(", ")
                  : "Page hint"}
              </span>
            </div>
            <h2>{item.title}</h2>
            <p className="dhContact" style={{ whiteSpace: "pre-wrap" }}>
              {item.answer}
            </p>
            {item.ctaHref && (
              <small className="dhMeta">
                Button: {item.ctaLabel} ({item.ctaHref})
              </small>
            )}
            <form action={removeNote} className="dhTicketForm">
              <input type="hidden" name="id" value={item.id} />
              <button type="submit" className="dhDangerBtn">
                Delete note
              </button>
            </form>
          </section>
        ))
      )}
    </div>
  );
}
