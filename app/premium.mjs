import { createHash } from "node:crypto";
import { address, escapeHtml, mailEnabled, sendResend } from "./delivery.mjs";

export async function notifyApproval(id, member) {
  const email = member?.email?.trim().toLowerCase();
  if (!mailEnabled() || !email || email.length > 254 || !address.test(email)) return false;
  const name = member.name?.trim();
  const greeting = name && name !== "Reader" ? "Dear " + name + "," : "Dear reader,";
  const url = "https://dearher.africa/";
  const subject = "Your Dear Her 2027 Premium access is active";
  const intro = "We’ve approved your Premium request. All twelve months, monthly cards and reflection pages are now yours to explore.";
  const help = "Sign in with this email address. If your planner is already open, refresh the page or choose Check access.";
  const payload = {
    to: [email],
    subject,
    text: [greeting, intro, "Open your planner: " + url, help, "With love,\nThe Dear Her team"].join("\n\n"),
    html: `<div style="background:#fcf6f2;padding:28px 16px;color:#402d34;font:16px/1.6 Arial,sans-serif">
      <div style="max-width:480px;margin:auto;background:white;padding:28px;border-radius:16px">
        <strong style="letter-spacing:3px;color:#865164">DEAR HER</strong>
        <h1 style="font:28px Georgia,serif">Your 2027 Premium planner is ready</h1>
        <p>${escapeHtml(greeting)}</p><p>${intro}</p>
        <p><a href="${url}" style="display:inline-block;background:#703d50;color:white;padding:12px 20px;border-radius:24px;text-decoration:none">Open your planner</a></p>
        <p>${help}</p><p>With love,<br>The Dear Her team</p>
      </div></div>`,
  };
  const key = createHash("sha256").update("premium-approved:2027:" + id).digest("hex");
  if (await sendResend("premium-approved", payload, key)) return true;
  await new Promise(resolve => setTimeout(resolve, 1100));
  return sendResend("premium-approved", payload, key);
}
