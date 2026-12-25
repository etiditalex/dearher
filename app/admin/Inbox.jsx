import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { staff } from "./staff.mjs";
import { queue, states, updateTicket } from "../vault.mjs";
import { memberByEmail } from "../storage.mjs";
import { runOnboard } from "./print-onboard.mjs";
async function change(form) {
  "use server";
  const actor=await staff((await cookies()).get("dh_staff")?.value);
  if(!actor) redirect("/admin");
  const ok=await updateTicket(form.get("id"),Number(form.get("rev")),form.get("state"),actor).catch(()=>false);
  redirect("/admin?inbox=1&page="+(Number(form.get("page"))||0)+"&notice="+(ok?"ok":"retry"));
}
async function onboardBuyer(form) {
  "use server";
  const actor=await staff((await cookies()).get("dh_staff")?.value);
  if(!actor) redirect("/admin");
  const result=await runOnboard(form);
  const notice=result.error?"invalid":result.created?(result.mailed?"invited":"code"):result.upgraded?"upgraded":"linked";
  if(notice==="code") redirect("/admin?onboard=1&notice=code");
  redirect("/admin?inbox=1&page="+(Number(form.get("page"))||0)+"&notice="+notice);
}
const when=t=>new Date(t).toLocaleString("en-KE",{timeZone:"Africa/Nairobi"});
export default async function Inbox({ page, notice }) {
  const result = await queue(page).catch(() => null);
  return (
    <div className="dhInbox">
      <section>
        <div className="dhHead">
          <h2>Print &amp; support</h2>
          {result && (
            <small className="dhBadge">
              {result.items.length} {result.items.length === 1 ? "request" : "requests"}
              {page > 0 ? " · Page " + (page + 1) : ""}
            </small>
          )}
        </div>
        <p>
          Contact customers directly. Share payment details privately and verify
          funds before marking an order paid. Times shown in Nairobi.
        </p>
        {notice && (
          <p role="status" className="dhNotice">
            {notice === "ok"
              ? "Status saved."
              : notice === "invited"
                ? "E-book account created and the set-password invite was emailed."
                : notice === "code"
                  ? "E-book account created. Open Onboarding to copy the one-time setup code."
                  : notice === "linked"
                    ? "This buyer already has an e-book account."
                    : notice === "upgraded"
                      ? "Existing e-book account upgraded to Premium."
                      : notice === "invalid"
                        ? "Check the buyer email and Premium confirmation, then retry."
              : "Update failed or another administrator made a change. Check the current status."}
          </p>
        )}
        {!result ? (
          <p role="alert">Unable to load requests. Refresh to retry.</p>
        ) : (
          !result.items.length && <p>No requests on this page.</p>
        )}
      </section>
      {result?.items.map((r) => (
        <PrintTicket key={r.id} ticket={r} page={page} />
      ))}
      {(page > 0 || result?.more) && (
        <section className="dhHead">
          {page > 0 ? (
            <a href={"/admin?inbox=1&page=" + (page - 1)}>← Previous</a>
          ) : (
            <span />
          )}
          {result?.more && (
            <a href={"/admin?inbox=1&page=" + (page + 1)}>Next →</a>
          )}
        </section>
      )}
    </div>
  );
}
async function PrintTicket({ ticket: r, page }) {
  const member = r.kind === "Print" && r.email ? await memberByEmail(r.email) : null;
  return (
        <section className="dhTicket">
          <div className="dhHead">
            <small className="dhMeta">
              {r.ref} · {when(r.created)}
            </small>
            <span className="dhBadge">{r.state}</span>
          </div>
          <h2>{r.kind === "Print" ? "Physical copy order" : "Support message"}</h2>
          {r.kind === "Print" ? (
            <>
              <p className="dhContact">
                <b>{r.name}</b> · <a href={"tel:" + r.phone}>{r.phone}</a>
                {r.email && (
                  <>
                    {" "}
                    ·{" "}
                    <a href={"mailto:" + encodeURIComponent(r.email)}>
                      {r.email}
                    </a>
                  </>
                )}{" "}
                · {r.town}
              </p>
              <p>
                {r.qty} × 2027 package · KSh{" "}
                {r.subtotal.toLocaleString("en-KE")} before delivery
              </p>
              <p>Cover names · {r.cover || "None requested"}</p>
              <p className="dhMeta">
                {member
                  ? "E-book account · " + member.plan
                  : "No e-book account yet"}
              </p>
              {r.email && r.state !== "Cancelled" && (
                <form action={onboardBuyer} className="dhGuideTrainForm">
                  <input type="hidden" name="page" value={page} />
                  <input type="hidden" name="name" value={r.name} />
                  <input type="hidden" name="email" value={r.email} />
                  <label>
                    E-book access
                    <select name="plan" defaultValue="free">
                      <option value="free">Free companion · reminders and January</option>
                      <option value="premium">Premium e-book · full year</option>
                    </select>
                  </label>
                  <label className="dhCheck">
                    <input type="checkbox" name="confirmPremium" value="yes" />
                    I verified this print buyer should receive Premium e-book access.
                  </label>
                  <button>
                    {member ? "Link or upgrade e-book" : "Onboard e-book"}
                  </button>
                </form>
              )}
            </>
          ) : (
            <>
              <p className="dhContact">
                <a href={"mailto:" + encodeURIComponent(r.email)}>{r.email}</a>
              </p>
              <p>{r.message}</p>
            </>
          )}
          {r.changed && (
            <small className="dhMeta">
              Updated by {r.actor} · {when(r.changed)}
            </small>
          )}
          <form action={change} className="dhTicketForm">
            <input type="hidden" name="page" value={page} />
            <input type="hidden" name="id" value={r.id} />
            <input type="hidden" name="rev" value={r.rev} />
            <select
              name="state"
              aria-label={"Status for " + r.ref}
              defaultValue={r.state}
            >
              {states
                .filter(
                  (s) =>
                    r.kind === "Print" ||
                    ["New", "Contacted", "Closed", "Cancelled"].includes(s),
                )
                .map((s) => (
                  <option key={s}>{s}</option>
                ))}
            </select>
            <button>Save status</button>
          </form>
        </section>
  );
}
