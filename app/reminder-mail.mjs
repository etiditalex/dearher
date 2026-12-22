import { createHmac, timingSafeEqual } from "node:crypto";
import { user, attempt } from "./storage.mjs";
import { mailEnabled } from "./mail.mjs";
import { topics, emailWindow } from "./reminder-time.mjs";

const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const sign = (...values) =>
  createHmac("sha256", process.env.RESEND_API_KEY.trim())
    .update(JSON.stringify(["dearher-reminder-v1", ...values]))
    .digest("hex");
const error = (message) => ({ error: message });

export async function processReminder(session, input) {
  const reader = await user(session);
  if (!reader || reader.id !== input?.readerId)
    return error("Your session changed. Refresh and sign in again.");
  if (!mailEnabled())
    return error(
      "Email reminders are unavailable. You can still use Google Calendar.",
    );
  const { id, proof, topic, time, lead, zone, requestId } = input;
  const cancel = input.action === "cancel";
  let payload, operation;
  if (cancel) {
    if (
      typeof id !== "string" ||
      !uuid.test(id) ||
      typeof proof !== "string" ||
      !/^[a-f0-9]{64}$/.test(proof) ||
      !timingSafeEqual(
        Buffer.from(proof),
        Buffer.from(sign("cancel", reader.id, id)),
      )
    )
      return error("This reminder cannot be cancelled from this account.");
    operation = sign("stop", reader.id, id);
  } else {
    if (
      input.action !== "schedule" ||
      typeof topic !== "string" ||
      !Object.hasOwn(topics, topic) ||
      !Number.isSafeInteger(time) ||
      ![0, 15, 60, 1440].includes(lead) ||
      typeof zone !== "string" ||
      zone.length > 80 ||
      typeof requestId !== "string" ||
      !uuid.test(requestId)
    )
      return error("Choose a reminder and a valid date and time.");
    const sendAt = time - lead * 60000;
    const delay = sendAt - Date.now();
    if (delay < 60000 || delay > emailWindow)
      return error(
        "Choose an email delivery time between one minute and 30 days from now.",
      );
    let date, month;
    try {
      date = new Intl.DateTimeFormat("en-GB", {
        dateStyle: "full",
        timeStyle: "long",
        timeZone: zone,
      }).format(time);
      month = new Intl.DateTimeFormat("en-US", {
        month: "numeric",
        timeZone: zone,
      }).format(time);
    } catch {
      return error("Choose a valid time zone.");
    }
    const url =
      topic === "card"
        ? "https://dearher.africa/cards?month=" + month
        : "https://dearher.africa/";
    const title = topics[topic];
    payload = {
      from:
        "Dear Her <" +
        (process.env.RESEND_FROM_EMAIL?.trim() || "hello@dearher.africa") +
        ">",
      to: [reader.email],
      subject: "Dear Her reminder • " + title,
      scheduled_at: new Date(sendAt).toISOString(),
      text: [
        title,
        date,
        "Open Dear Her: " + url,
        "You scheduled this reminder in your Dear Her planner.",
      ].join("\n\n"),
      html:
        '<div style="padding:28px;background:#fcf6f2;color:#422e35;font:16px/1.6 Arial"><b style="letter-spacing:3px;color:#894758">DEAR HER</b><h1 style="font:28px Georgia">' +
        title +
        "</h1><p>" +
        date +
        '</p><a style="color:#894758" href="' +
        url +
        '">Open Dear Her</a><p>You scheduled this reminder in your Dear Her planner.</p></div>',
    };
    operation = sign("schedule", reader.id, requestId, topic, time, lead, zone);
  }
  if (
    (await attempt(
      (cancel ? "cancel-reminder:" : "schedule-reminder:") + reader.id,
    )) > 10
  )
    return error("Too many requests. Try again in 15 minutes.");
  try {
    const response = await fetch(
      "https://api.resend.com/emails" + (cancel ? "/" + id + "/cancel" : ""),
      {
        method: "POST",
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(10000),
        headers: {
          Authorization: "Bearer " + process.env.RESEND_API_KEY.trim(),
          "Content-Type": "application/json",
          "Idempotency-Key": operation,
        },
        body: JSON.stringify(payload || {}),
      },
    );
    if (!response.ok)
      return error(
        cancel
          ? "Cancellation failed. The email may already have been sent."
          : "Resend could not schedule that email. Try again later.",
      );
    if (cancel) return { cancelled: true };
    const result = await response.json();
    if (!uuid.test(result?.id)) throw Error();
    return { id: result.id, proof: sign("cancel", reader.id, result.id) };
  } catch {
    return error(
      "Could not confirm the request. Retry without changing the reminder.",
    );
  }
}
