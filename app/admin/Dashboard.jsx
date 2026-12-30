"use client";
import { useState } from "react";
import {
  Users,
  LayoutDashboard,
  Search,
  ClipboardList,
  Package,
  History,
  Download,
  LogOut,
  Sparkles,
  BookOpenText,
  ArrowUpRight,
  UserPlus,
} from "lucide-react";
import { paidCopy, trialOpen } from "../trial.mjs";
const date = (t) => new Date(t + 10800000).toISOString().slice(0, 10);
export default function Dashboard({
  members,
  events,
  actor,
  notice,
  inbox,
  trainer,
  onboard,
  initialTab = "Overview",
}) {
  const [tab, go] = useState(initialTab),
    [query, search] = useState(""),
    [order, sort] = useState("Newest"),
    [range, period] = useState(7),
    [page, setPage] = useState(0),
    [selected, select] = useState(null);
  const total = members.length,
    pending = members.filter((m) => m.plan === "pending"),
    premium = members.filter((m) => m.plan === "premium").length,
    share = total ? Math.round((100 * premium) / total) : 0;
  const rows = (tab === "Requests" ? pending : members).filter((m) =>
    (m.email + " " + m.plan + " " + m.name)
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  if (order === "Email") rows.sort((a, b) => a.email.localeCompare(b.email));
  if (order === "Oldest") rows.reverse();
  const home = tab === "Overview",
    size = home ? 4 : 12;
  function nav(s) {
    go(s);
    search("");
    setPage(0);
    select(null);
    if (typeof window !== "undefined") {
      const target =
        s === "Print & support"
          ? "/admin?inbox=1"
          : s === "Train Guide"
            ? "/admin?guide=1"
            : s === "Onboarding"
              ? "/admin?onboard=1"
              : "/admin";
      if (location.pathname + location.search !== target)
        history.replaceState(null, "", target);
    }
  }
  const days = Array.from({ length: range }, (_, i) =>
    date(Date.now() - (range - 1 - i) * 86400000),
  );
  const counts = days.map(
    (d) => members.filter((m) => m.joined && date(m.joined) === d).length,
  );
  const points = counts
    .map((n, i) => [
      (i * 400) / (range - 1),
      125 - (n * 112) / Math.max(1, ...counts),
    ])
    .join(" ");
  const activity = (
    <section>
      <h2>Recent activity</h2>
      {!events.length && <p>Membership decisions will appear here.</p>}
      {events.slice(0, home ? 3 : 100).map((e, i) => (
        <div key={i} className="dhEvent">
          <b>{e.action}</b> {members.find((m) => m.id === e.member)?.email}
          <p>
            {date(e.at)} · {e.actor}
          </p>
        </div>
      ))}
    </section>
  );
  return (
    <div className="dhAdmin dhLayout">
      <div className="dhSidebar">
        <h2>
          <Sparkles /> Dear Her
        </h2>
        <label>
          <Search />
          <input
            type="search"
            placeholder="Search members"
            aria-label="Search members"
            value={query}
            onChange={(e) => {
              go("Members");
              setPage(0);
              search(e.target.value);
            }}
          />
        </label>
        <div className="dhNav">
          {[
            ["Overview", LayoutDashboard],
            ["Members", Users],
            ["Requests", ClipboardList],
            ["Print & support", Package],
            ["Onboarding", UserPlus],
            ["Train Guide", BookOpenText],
            ["Activity", History],
          ].map(([s, I]) => (
            <button
              key={s}
              className={tab === s ? "chosen" : ""}
              onClick={() => nav(s)}
            >
              <I />
              {s}
            </button>
          ))}
          <a href="/admin/export">
            <Download />
            Export CSV
          </a>
        </div>
        <div className="dhIdentity">
          <b>Administrator</b>
          <p>{actor}</p>
        </div>
        <form method="post" action="/admin/session">
          <button name="mode" value="logout">
            <LogOut />
            Sign out
          </button>
        </form>
      </div>
      <div className="dhBody">
        {notice && <p role="status">{notice}</p>}
        {home && (
          <div className="dhStats">
            <section>
              <h2>Total members</h2>
              <strong>
                {total} <ArrowUpRight />
              </strong>
              <button onClick={() => nav("Members")}>View members →</button>
            </section>
            <section>
              <h2>Pending requests</h2>
              <strong>{pending.length}</strong>
              <button onClick={() => nav("Requests")}>Review requests →</button>
            </section>
            <section className="dhGauge">
              <h2>Premium share</h2>
              <svg viewBox="0 0 200 110">
                <path d="M12 98 A88 88 0 0 1 188 98" stroke="#fff4df" />
                {share > 0 && (
                  <path
                    d="M12 98 A88 88 0 0 1 188 98"
                    stroke="#ffcb72"
                    pathLength="100"
                    strokeDasharray={share + " 100"}
                  />
                )}
                <text x="100" y="91" textAnchor="middle">
                  {share}%
                </text>
              </svg>
            </section>
          </div>
        )}
        <div className={home ? "dhGrid" : ""}>
          {tab === "Print & support" ? (
            inbox
          ) : tab === "Onboarding" ? (
            onboard
          ) : tab === "Train Guide" ? (
            trainer
          ) : tab === "Activity" ? (
            activity
          ) : (
            <section>
              <div className="dhHead">
                <h2>{tab === "Requests" ? "Upgrade requests" : "Members"}</h2>
                <select
                  aria-label="Sort members"
                  value={order}
                  onChange={(e) => {
                    sort(e.target.value);
                    setPage(0);
                  }}
                >
                  {["Newest", "Oldest", "Email"].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
              {!rows.length && (
                <p>
                  {query
                    ? "No matching readers."
                    : tab === "Requests"
                      ? "No pending requests."
                      : "No registrations yet."}
                </p>
              )}
              {rows.slice(page * size, page * size + size).map((m, i) => (
                <div className="dhReader" key={m.id}>
                  <button
                    onClick={() => select(selected === m.id ? null : m.id)}
                    aria-expanded={selected === m.id}
                  >
                    <b>{m.email[0].toUpperCase()}</b>
                    <span>
                      {m.email}
                      <small>
                        {m.plan} ·{" "}
                        {m.joined ? date(m.joined) : "Date unavailable"}
                      </small>
                    </span>
                    {m.plan === "pending" ? "Review" : "Details"}
                  </button>
                  {selected === m.id && (
                    <div className="dhDetails">
                      {m.plan==="pending" && <p><a href={"mailto:"+encodeURIComponent(m.email)+"?subject=Dear%20Her%202027%20Premium"}>Email payment instructions for KSh 2,499</a> · Verify payment before approval.</p>}
                      <p>Member ID · {m.id}</p>
                      <p>
                        {paidCopy(m.plan)
                          ? "Paid · Premium. Print and download are open."
                          : trialOpen(m.joined)
                            ? "Free trial · 7 days from registration. Print and download stay closed until Premium is marked paid."
                            : "Trial ended. Print and download stay closed until Premium is marked paid."}
                      </p>
                      {m.plan === "pending" && (
                        <form action="/admin/session" method="post">
                          <input type="hidden" name="id" value={m.id} />
                          <button name="decision" value="premium">
                            Confirm & approve Premium
                          </button>
                          <button name="decision" value="free">
                            Decline
                          </button>
                        </form>
                      )}
                    </div>
                  )}
                </div>
              ))}
              {home ? (
                <button onClick={() => nav("Members")}>All members →</button>
              ) : (
                <div className="dhHead">
                  <button disabled={!page} onClick={() => setPage(page - 1)}>
                    Previous
                  </button>
                  <span>{rows.length} results</span>
                  <button
                    disabled={(page + 1) * size >= rows.length}
                    onClick={() => setPage(page + 1)}
                  >
                    Next
                  </button>
                </div>
              )}
            </section>
          )}
          {home && (
            <div className="dhRight">
              <section>
                <div className="dhHead">
                  <h2>New members</h2>
                  <select
                    aria-label="Registration period"
                    value={range}
                    onChange={(e) => period(Number(e.target.value))}
                  >
                    <option value="7">7 days</option>
                    <option value="30">30 days</option>
                  </select>
                </div>
                <svg
                  className="dhChart"
                  viewBox="0 0 400 135"
                  role="img"
                  aria-label={days
                    .map((d, i) => d + " " + counts[i])
                    .join(", ")}
                >
                  <defs>
                    <linearGradient id="growth" x2="0" y2="1">
                      <stop stopColor="#ace8b2" />
                      <stop offset="100%" stopColor="#f6fff6" />
                    </linearGradient>
                  </defs>
                  {[15, 52, 89, 125].map((y) => (
                    <path key={y} stroke="#eee" d={"M0 " + y + "h400"} />
                  ))}
                  <polygon
                    points={"0,125 " + points + " 400,125"}
                    fill="url(#growth)"
                  />
                  <polyline
                    points={points}
                    fill="none"
                    stroke="#48a85b"
                    strokeWidth="2"
                  />
                </svg>
                <div className="dhHead">
                  <p>{days[0]}</p>
                  <b>{counts.reduce((a, b) => a + b, 0)} joined</b>
                  <p>{days.at(-1)}</p>
                </div>
              </section>
              <div className="dhMini">
                {[
                  ["Free", total - premium - pending.length],
                  ["Premium", premium],
                  ["Total", total],
                ].map(([s, n]) => (
                  <section key={s}>
                    <p>{s}</p>
                    <b>{n}</b>
                  </section>
                ))}
              </div>
            </div>
          )}
        </div>
        {home && (
          <div className="dhGrid">
            <section>
              <h2>Upgrade requests</h2>
              {pending.length === 0 && <p>No pending requests.</p>}
              {pending.slice(0, 3).map((m) => (
                <button
                  key={m.id}
                  onClick={() => {
                    nav("Requests");
                    select(m.id);
                    sort("Newest");
                  }}
                >
                  {m.email} →
                </button>
              ))}
              <button onClick={() => nav("Requests")}>Review requests →</button>
            </section>
            {activity}
          </div>
        )}
      </div>
    </div>
  );
}
