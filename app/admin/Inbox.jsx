import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { staff } from "./staff.mjs";
import { queue, states, updateTicket } from "../vault.mjs";
async function change(form) {
  "use server";
  const actor=await staff((await cookies()).get("dh_staff")?.value);
  if(!actor) redirect("/admin");
  const ok=await updateTicket(form.get("id"),Number(form.get("rev")),form.get("state"),actor).catch(()=>false);
  redirect("/admin?inbox=1&page="+(Number(form.get("page"))||0)+"&notice="+(ok?"ok":"retry"));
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
        <section key={r.id} className="dhTicket">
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
