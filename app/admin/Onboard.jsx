import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { staff } from "./staff.mjs";
import { recentPrintOrders } from "../vault.mjs";
import { buyersWithAccounts, clearInvite, readInvite, runOnboard } from "./print-onboard.mjs";

async function onboard(form) {
  "use server";
  const actor = await staff((await cookies()).get("dh_staff")?.value);
  if (!actor) redirect("/admin");
  const result = await runOnboard(form);
  const notice = result.error
    ? "invalid"
    : result.created
      ? result.mailed
        ? "invited"
        : "code"
      : result.upgraded
        ? "upgraded"
        : "linked";
  const from = form.get("from") === "inbox" ? "&inbox=1" : "&onboard=1";
  redirect("/admin?" + from.slice(1) + "&notice=" + notice);
}

async function dismissInvite() {
  "use server";
  const actor = await staff((await cookies()).get("dh_staff")?.value);
  if (!actor) redirect("/admin");
  await clearInvite();
  redirect("/admin?onboard=1");
}

function noticeText(notice) {
  return (
    {
      invited: "E-book account created and the set-password invite was emailed.",
      code: "E-book account created. Share the one-time setup code privately.",
      linked: "This buyer already has an e-book account. They can sign in and use reminders.",
      upgraded: "Existing e-book account upgraded to Premium.",
      invalid: "Check the buyer name, email and Premium confirmation, then retry.",
    }[notice] || ""
  );
}

export default async function Onboard({ notice }) {
  const actor = await staff((await cookies()).get("dh_staff")?.value);
  if (!actor) redirect("/admin");
  const [invite, orders] = await Promise.all([
    readInvite(),
    recentPrintOrders().catch(() => []),
  ]);
  const buyers = await buyersWithAccounts(orders);
  return (
    <div className="dhInbox">
      <section>
        <div className="dhHead">
          <h2>Print buyer e-book onboarding</h2>
        </div>
        <p>
          Use this when someone who bought a physical copy wants the e-book for
          reminders, the calendar and daily check-ins. Free companion access is
          a 7-day trial. Grant Premium only after you have verified payment.
          Print and download stay closed until Premium is marked paid.
        </p>
        {noticeText(notice) && (
          <p role="status" className="dhNotice">
            {noticeText(notice)}
          </p>
        )}
        {invite?.code && (
          <div className="dhInvite">
            <p>
              Setup code for <b>{invite.email}</b>
            </p>
            <p className="dhCode">{invite.code}</p>
            <p>
              Share this privately. It expires in 15 minutes and opens the
              password page at /?reset=1.
            </p>
            <form action={dismissInvite}>
              <button>I have shared this code</button>
            </form>
          </div>
        )}
        <form action={onboard} className="dhGuideTrainForm">
          <input type="hidden" name="from" value="onboard" />
          <div className="dhTrainRow">
            <label>
              Buyer name
              <input name="name" required maxLength={80} autoComplete="name" />
            </label>
            <label>
              Buyer email
              <input
                name="email"
                type="email"
                required
                maxLength={254}
                autoComplete="email"
              />
            </label>
          </div>
          <label>
            E-book access
            <select name="plan" defaultValue="free">
              <option value="free">Free companion · 7-day trial</option>
              <option value="premium">Premium e-book · full year</option>
            </select>
          </label>
          <label className="dhCheck">
            <input type="checkbox" name="confirmPremium" value="yes" />
            I verified this print buyer should receive Premium e-book access.
          </label>
          <button>Onboard e-book</button>
        </form>
      </section>
      <section>
        <div className="dhHead">
          <h2>Recent physical copy orders</h2>
        </div>
        {!buyers.length && <p>No print orders yet.</p>}
        {buyers.map((order) => (
          <article key={order.id} className="dhTicket">
            <div className="dhHead">
              <small className="dhMeta">
                {order.ref} · {order.state}
              </small>
              <span className="dhBadge">
                {order.member
                  ? "E-book · " + order.member.plan
                  : "No e-book yet"}
              </span>
            </div>
            <p className="dhContact">
              <b>{order.name}</b>
              {order.email ? " · " + order.email : ""}
            </p>
            {order.state !== "Cancelled" && (
              <form action={onboard} className="dhGuideTrainForm">
                <input type="hidden" name="from" value="onboard" />
                <input type="hidden" name="name" value={order.name} />
                <input type="hidden" name="email" value={order.email || ""} />
                <label>
                  E-book access
                  <select name="plan" defaultValue="free">
                    <option value="free">Free companion</option>
                    <option value="premium">Premium e-book</option>
                  </select>
                </label>
                <label className="dhCheck">
                  <input type="checkbox" name="confirmPremium" value="yes" />
                  Premium verified
                </label>
                <button>
                  {order.member ? "Link or upgrade e-book" : "Onboard e-book"}
                </button>
              </form>
            )}
          </article>
        ))}
      </section>
    </div>
  );
}
