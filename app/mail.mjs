import { createHash } from "node:crypto";
import { attempt, recoveryCode } from "./storage.mjs";

const address = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
const sender = () =>
  process.env.RESEND_FROM_EMAIL?.trim() || "hello@dearher.africa";
export function mailEnabled() {
  return Boolean(process.env.RESEND_API_KEY?.trim() && address.test(sender()));
}

function message(code) {
  const subject = code
    ? "Your Dear Her password reset code"
    : "Welcome to Dear Her";
  const title = code ? "Reset your password" : "A fresh page for you";
  const intro = code
    ? "Enter this code on the Dear Her password reset page within 15 minutes. Only the latest code works."
    : "Your free planner is ready. Start with one intention for the year, then choose one small step you can take this week.";
  const footer = code
    ? "Keep this code private. If you didn’t request it, you can ignore this email."
    : "If you didn’t create a Dear Her account, you can ignore this email.";
  const url = "https://dearher.africa/" + (code ? "?reset=1" : "?login=1");
  const label = code ? "Reset password" : "Open my planner";
  return {
    subject,
    text: [title, intro, code, label + " — " + url, footer, "Dear Her"]
      .filter(Boolean)
      .join("\n\n"),
    html: `<div style="background:#fcf6f2;padding:28px 16px;color:#402d34;font:16px/1.6 Arial,sans-serif"><div style="max-width:480px;margin:auto;background:white;padding:28px;border-radius:16px"><strong style="letter-spacing:3px;color:#865164">DEAR HER</strong><h1 style="font:30px Georgia,serif">${title}</h1><p>${intro}</p>${code ? '<p style="font:16px monospace;word-break:break-all;background:#fcf6f2;padding:16px">' + code + "</p>" : ""}<p><a style="display:inline-block;background:#703d50;color:white;padding:12px 20px;border-radius:24px;text-decoration:none" href="${url}">${label}</a></p><p style="font-size:13px;color:#685d62">${footer}</p></div></div>`,
  };
}

// Called after the response so delivery cannot block login or reveal account existence.
export async function readerEmail(kind, raw) {
  const email = raw.trim().toLowerCase();
  if (
    !mailEnabled() ||
    !address.test(email) ||
    email.length > 254 ||
    !["welcome", "recovery"].includes(kind)
  )
    return false;
  try {
    const digest = createHash("sha256")
      .update(kind + ":" + email)
      .digest("hex");
    if ((await attempt(digest)) > (kind === "recovery" ? 3 : 1)) return false;
    const code = kind === "recovery" ? await recoveryCode(email) : null;
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
      headers: {
        Authorization: "Bearer " + process.env.RESEND_API_KEY.trim(),
        "Content-Type": "application/json",
        "Idempotency-Key":
          kind === "welcome"
            ? digest
            : createHash("sha256").update(code).digest("hex"),
      },
      body: JSON.stringify({
        from: "Dear Her <" + sender() + ">",
        to: [email],
        ...message(code),
      }),
    });
    if (!response.ok) console.error("Resend rejected", kind, response.status);
    return response.ok;
  } catch (error) {
    if (!["Unknown member", "Unknown reader"].includes(error.message))
      console.error("Reader email failed", kind);
    return false;
  }
}
