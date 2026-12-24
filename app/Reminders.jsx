"use client";
import { useState, useRef, useEffect } from "react";
import { Bell, CalendarPlus, Mail, X } from "lucide-react";
import { googleEvent, topics, emailWindow } from "./reminder-time.mjs";

function localDate(date) {
  return new Date(+date - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
const display = (time) =>
  new Date(time).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });

export default function Reminders({ member, send, selectedDate, dialog }) {
  const [date, setDate] = useState(""),
    [clock, setClock] = useState("09:00"),
    [topic, setTopic] = useState("plan"),
    [lead, setLead] = useState(0),
    [status, report] = useState(""),
    [busy, setBusy] = useState(false),
    [items, setItems] = useState([]),
    [now, tick] = useState(0),
    [zone, setZone] = useState("UTC");
  const key = "dearher:reminders:" + member.id;
  const retry = useRef(null);
  function readList() {
    const stored = JSON.parse(localStorage.getItem(key) || "[]");
    return stored.filter(
      (row) => row?.sendAt > Date.now() && Object.hasOwn(topics, row.topic),
    );
  }
  useEffect(() => {
    setZone(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
  }, []);
  useEffect(() => {
    if (!selectedDate) return;
    const chosen =
      selectedDate.day || localDate(new Date(Date.now() + 86400000));
    setDate(chosen);
    setClock("09:00");
    setLead(0);
    report("");
    tick(Date.now());
    try {
      setItems(readList());
    } catch {
      report("Enable browser storage to manage scheduled emails.");
    }
    dialog.current.showModal();
    const timer = setInterval(() => tick(Date.now()), 15000);
    return () => clearInterval(timer);
  }, [selectedDate, dialog, key]);
  const time = new Date(date + "T" + clock).getTime(),
    sendAt = time - lead * 60000;
  const valid =
    Number.isFinite(time) &&
    time > now &&
    new Date(time).getHours() === Number(clock.slice(0, 2)) &&
    date.slice(0, 4) !== "0000";
  const duplicate = items.some(
    (row) => row.topic === topic && row.time === time && row.sendAt === sendAt,
  );
  const problem = !send
    ? "Email reminders are unavailable."
    : !valid
      ? "Choose a future date and time."
      : sendAt - now < 60000
        ? "Email delivery must be at least one minute from now."
        : sendAt - now > emailWindow
          ? "Schedule the email within 30 days of delivery. Google Calendar is available now."
          : duplicate
            ? "This email is already scheduled."
            : "";
  async function submit(row) {
    if (busy || !send || (!row && problem)) return;
    setBusy(true);
    report("");
    try {
      const saved = readList();
      localStorage.setItem(key, JSON.stringify(saved));
      if (
        !row &&
        saved.some(
          (r) => r.topic === topic && r.sendAt === sendAt && r.time === time,
        )
      ) {
        setItems(saved);
        report("This email is already scheduled.");
        return;
      }
      const requestId = (retry.current ||= crypto.randomUUID());
      const result = await send(
        row
          ? {
              action: "cancel",
              readerId: member.id,
              id: row.id,
              proof: row.proof,
            }
          : {
              action: "schedule",
              readerId: member.id,
              topic,
              time,
              zone,
              lead,
              requestId,
            },
      );
      if (result.error) {
        report(result.error);
        return;
      }
      retry.current = null;
      const next = row
        ? saved.filter((r) => r.id !== row.id)
        : [...saved, { ...result, time, topic, sendAt }].sort(
            (a, b) => a.sendAt - b.sendAt,
          );
      setItems(next);
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        report(
          row
            ? "Email cancelled. Could not update this browser."
            : "Email scheduled, but the cancellation details could not be saved.",
        );
        return;
      }
      report(
        row
          ? "Email cancelled. Google Calendar events are managed separately."
          : "Email scheduled for " + display(sendAt) + ".",
      );
    } catch {
      report(
        "Could not confirm the request. Check your connection and browser storage before retrying.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="reminderBody">
      <div className="reminderLine">
        <small>DEAR HER</small>
        <button
          type="button"
          aria-label="Close reminders"
          onClick={() => dialog.current.close()}
        >
          <X />
        </button>
      </div>
      <h2 id="reminder-title">Reminders</h2>
      <fieldset
        disabled={busy}
        onChange={() => {
          report("");
          retry.current = null;
        }}
      >
        <label>
          Remind me to
          <select value={topic} onChange={(e) => setTopic(e.target.value)}>
            {Object.entries(topics).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <div className="reminderDate">
          <label>
            Date
            <input
              type="date"
              value={date}
              min={now ? localDate(new Date(now)) : undefined}
              max="9999-12-31"
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label>
            Time
            <input
              type="time"
              value={clock}
              onChange={(e) => setClock(e.target.value)}
            />
          </label>
        </div>
        <p>Local time · {zone.replaceAll("_", " ")}</p>
        {valid ? (
          <a
            className="reminderAction"
            target="_blank"
            rel="noopener noreferrer"
            href={googleEvent(topic, time, zone)}
          >
            <CalendarPlus />
            Add to Google Calendar
          </a>
        ) : (
          <p>Choose a future date and time for Google Calendar.</p>
        )}
        <p>Choose a notification and press Save in Google Calendar.</p>
        {send ? (
          <>
            <label>
              Email reminder
              <select
                value={lead}
                onChange={(e) => setLead(Number(e.target.value))}
              >
                <option value="0">At the scheduled time</option>
                <option value="15">15 minutes before</option>
                <option value="60">1 hour before</option>
                <option value="1440">1 day before</option>
              </select>
            </label>
            <p>
              To {member.email} {valid && !problem && " · " + display(sendAt)}
            </p>
            <button
              type="button"
              className="reminderAction reminderSend"
              disabled={!!problem || busy}
              onClick={() => submit(null)}
            >
              <Mail /> Schedule email
            </button>
          </>
        ) : (
          <p>
            Use Google Calendar above to receive reminders on your phone or
            calendar.
          </p>
        )}
      </fieldset>
      {send && (
        <>
          <p role="status">{busy ? "Please wait…" : status || problem}</p>
          <h3>
            <Bell /> Upcoming emails
          </h3>
          <p>
            Manage emails in this browser. Delivery continues when you close it.
            Calendar events are separate.
          </p>
          {items
            .filter((r) => r.sendAt > now)
            .map((r) => (
              <div className="reminderLine reminderRow" key={r.id}>
                <div>
                  <b>{topics[r.topic]}</b>
                  <br />
                  {display(r.sendAt)}
                </div>
                <button
                  type="button"
                  disabled={busy || !send}
                  onClick={() => submit(r)}
                  aria-label={
                    "Cancel email for " +
                    topics[r.topic] +
                    " on " +
                    display(r.sendAt)
                  }
                >
                  Cancel
                </button>
              </div>
            ))}
          {!items.some((r) => r.sendAt > now) && (
            <p>No upcoming emails on this device.</p>
          )}
        </>
      )}
    </div>
  );
}
