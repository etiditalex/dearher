import { createHash } from "node:crypto";
import { attempt, recoveryCode } from "./storage.mjs";

const address = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
const sender = () =>
  process.env.RESEND_FROM_EMAIL?.trim() || "hello@dearher.africa";
const escapeHtml = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export function mailEnabled() {
  return Boolean(process.env.RESEND_API_KEY?.trim() && address.test(sender()));
}

async function sendResend(kind, payload, idempotencyKey) {
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
      headers: {
        Authorization: "Bearer " + process.env.RESEND_API_KEY.trim(),
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({
        from: "Dear Her <" + sender() + ">",
        ...payload,
      }),
    });
    if (!response.ok) console.error("Resend rejected", kind, response.status);
    return response.ok;
  } catch {
    console.error("Resend request failed", kind);
    return false;
  }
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

function orderMessage(order, isAdmin) {
  const subtotal = "KSh " + Number(order.subtotal).toLocaleString("en-KE");
  const cover = order.cover || "None requested";
  const rows = [
    ["Reference", order.ref],
    ...(isAdmin
      ? [
          ["Customer", order.name],
          ["Email", order.email],
        ]
      : []),
    ["Phone", order.phone],
    ["Delivery town", order.town],
    ["Quantity", order.qty + " × Dear Her 2027 Print Edition"],
    ["Cover name(s)", cover],
    ["Subtotal", subtotal + " (before delivery)"],
  ];
  const subject = isAdmin
    ? "New Dear Her print order · " + order.ref
    : "Dear Her print order received · " + order.ref;
  const title = isAdmin
    ? "New physical copy order"
    : "We received your print order";
  const intro = isAdmin
    ? "A new Dear Her 2027 physical copy order has been captured in the admin dashboard."
    : "Thank you, " +
      order.name +
      ". We’ve received your request for the Dear Her 2027 physical planner and will contact you to confirm delivery and share payment details. No payment has been taken.";
  const url = isAdmin
    ? "https://dearher.africa/admin?inbox=1"
    : "https://dearher.africa/#print";
  const label = isAdmin ? "Open Print & support inbox" : "Visit Dear Her";
  const footer = isAdmin
    ? "Contact the customer directly and verify payment before marking the order paid."
    : "Keep your order reference (" +
      order.ref +
      ") handy when we reach out. If you didn’t place this order, you can ignore this email.";
  const detailsText = rows.map(([k, v]) => k + ": " + v).join("\n");
  const detailsHtml = rows
    .map(
      ([k, v]) =>
        `<tr><td style="padding:6px 12px 6px 0;color:#685d62;vertical-align:top;white-space:nowrap">${escapeHtml(k)}</td><td style="padding:6px 0;font-weight:600">${escapeHtml(v)}</td></tr>`,
    )
    .join("");
  return {
    subject,
    text: [title, intro, detailsText, label + " — " + url, footer, "Dear Her"].join(
      "\n\n",
    ),
    html: `<div style="background:#fcf6f2;padding:28px 16px;color:#402d34;font:16px/1.6 Arial,sans-serif"><div style="max-width:520px;margin:auto;background:white;padding:28px;border-radius:16px"><strong style="letter-spacing:3px;color:#865164">DEAR HER</strong><h1 style="font:28px Georgia,serif">${escapeHtml(title)}</h1><p>${escapeHtml(intro)}</p><table style="width:100%;border-collapse:collapse;background:#fcf6f2;border-radius:12px;padding:14px 16px;margin:18px 0;font-size:14px"><tbody>${detailsHtml}</tbody></table><p><a style="display:inline-block;background:#703d50;color:white;padding:12px 20px;border-radius:24px;text-decoration:none" href="${url}">${escapeHtml(label)}</a></p><p style="font-size:13px;color:#685d62">${escapeHtml(footer)}</p></div></div>`,
  };
}

export async function printOrderEmail(order) {
  if (!mailEnabled() || !order?.ref) return { customer: false, admin: false };
  const customerEmail = String(order.email || "").trim().toLowerCase();
  const adminEmail = (
    process.env.DH_ORDERS_EMAIL ||
    process.env.DH_ADMIN_EMAIL ||
    ""
  )
    .trim()
    .toLowerCase();
  const key = (role, to) =>
    createHash("sha256")
      .update("print:" + role + ":" + order.ref + ":" + to)
      .digest("hex");
  const validCustomer =
    address.test(customerEmail) && customerEmail.length <= 254;
  const validAdmin = address.test(adminEmail) && adminEmail.length <= 254;
  const [customer, admin] = await Promise.all([
    validCustomer
      ? sendResend(
          "print-customer",
          {
            to: [customerEmail],
            ...(validAdmin ? { reply_to: adminEmail } : {}),
            ...orderMessage({ ...order, email: customerEmail }, false),
          },
          key("customer", customerEmail),
        )
      : false,
    validAdmin
      ? sendResend(
          "print-admin",
          {
            to: [adminEmail],
            ...(validCustomer ? { reply_to: customerEmail } : {}),
            ...orderMessage({ ...order, email: customerEmail }, true),
          },
          key("admin", adminEmail),
        )
      : false,
  ]);
  return { customer, admin };
}

export async function upgradeRequestEmail(member) {
  if (!mailEnabled() || !member?.id || !member?.email)
    return { customer: false, admin: false };
  const customerEmail = String(member.email).trim().toLowerCase();
  const adminEmail = (
    process.env.DH_ORDERS_EMAIL ||
    process.env.DH_ADMIN_EMAIL ||
    ""
  )
    .trim()
    .toLowerCase();
  const validCustomer =
    address.test(customerEmail) && customerEmail.length <= 254;
  const validAdmin = address.test(adminEmail) && adminEmail.length <= 254;
  const day = new Date().toISOString().slice(0, 10);
  const key = (role, to) =>
    createHash("sha256")
      .update("upgrade:" + role + ":" + member.id + ":" + day + ":" + to)
      .digest("hex");
  const displayName =
    member.name && member.name !== "Reader" ? member.name : "Dear Her reader";
  const customerUrl = "https://dearher.africa/?plans=1";
  const adminUrl = "https://dearher.africa/admin";
  const [customer, admin] = await Promise.all([
    validCustomer
      ? sendResend(
          "upgrade-customer",
          {
            to: [customerEmail],
            ...(validAdmin ? { reply_to: adminEmail } : {}),
            subject: "Dear Her 2027 Premium request received",
            text: [
              "We received your Premium request",
              "Thank you, " +
                displayName +
                ". Premium is KSh 2,499. Our team will email payment instructions shortly. Keep using your Free planner until payment is verified, then refresh or choose Check access.",
              "View membership — " + customerUrl,
              "No online charge has been taken. Dear Her",
            ].join("\n\n"),
            html: `<div style="background:#fcf6f2;padding:28px 16px;color:#402d34;font:16px/1.6 Arial,sans-serif"><div style="max-width:480px;margin:auto;background:white;padding:28px;border-radius:16px"><strong style="letter-spacing:3px;color:#865164">DEAR HER</strong><h1 style="font:28px Georgia,serif">We received your Premium request</h1><p>Thank you, ${escapeHtml(displayName)}. Premium is KSh 2,499. Our team will email payment instructions shortly. Keep using your Free planner until payment is verified, then refresh or choose Check access.</p><p><a style="display:inline-block;background:#703d50;color:white;padding:12px 20px;border-radius:24px;text-decoration:none" href="${customerUrl}">View membership</a></p><p style="font-size:13px;color:#685d62">No online charge has been taken.</p></div></div>`,
          },
          key("customer", customerEmail),
        )
      : false,
    validAdmin
      ? sendResend(
          "upgrade-admin",
          {
            to: [adminEmail],
            ...(validCustomer ? { reply_to: customerEmail } : {}),
            subject: "New Dear Her Premium request · " + customerEmail,
            text: [
              "New Premium upgrade request",
              displayName +
                " (" +
                customerEmail +
                ") requested Dear Her 2027 Premium access.",
              "Review request — " + adminUrl,
              "Share payment instructions for Premium at KSh 2,499 and verify payment before approving.",
            ].join("\n\n"),
            html: `<div style="background:#fcf6f2;padding:28px 16px;color:#402d34;font:16px/1.6 Arial,sans-serif"><div style="max-width:480px;margin:auto;background:white;padding:28px;border-radius:16px"><strong style="letter-spacing:3px;color:#865164">DEAR HER</strong><h1 style="font:28px Georgia,serif">New Premium upgrade request</h1><p><strong>${escapeHtml(displayName)}</strong> (${escapeHtml(customerEmail)}) requested Dear Her 2027 Premium access.</p><p><a style="display:inline-block;background:#703d50;color:white;padding:12px 20px;border-radius:24px;text-decoration:none" href="${adminUrl}">Review in Admin</a></p><p style="font-size:13px;color:#685d62">Share payment instructions for Premium at KSh 2,499 and verify payment before approving.</p></div></div>`,
          },
          key("admin", adminEmail),
        )
      : false,
  ]);
  return { customer, admin };
}

export async function supportRequestEmail({ ref, email, message }) {
  if (!mailEnabled() || !ref) return false;
  const adminEmail = (
    process.env.DH_ORDERS_EMAIL ||
    process.env.DH_ADMIN_EMAIL ||
    ""
  )
    .trim()
    .toLowerCase();
  const customerEmail = String(email || "").trim().toLowerCase();
  if (!address.test(adminEmail) || adminEmail.length > 254) return false;
  const validCustomer =
    address.test(customerEmail) && customerEmail.length <= 254;
  const key = createHash("sha256")
    .update("support:admin:" + ref + ":" + adminEmail)
    .digest("hex");
  const adminUrl = "https://dearher.africa/admin?inbox=1";
  return sendResend(
    "support-admin",
    {
      to: [adminEmail],
      ...(validCustomer ? { reply_to: customerEmail } : {}),
      subject: "New Dear Her support message · " + ref,
      text: [
        "New support request (" + ref + ")",
        "From: " + customerEmail,
        String(message || ""),
        "Open inbox — " + adminUrl,
      ].join("\n\n"),
      html: `<div style="background:#fcf6f2;padding:28px 16px;color:#402d34;font:16px/1.6 Arial,sans-serif"><div style="max-width:520px;margin:auto;background:white;padding:28px;border-radius:16px"><strong style="letter-spacing:3px;color:#865164">DEAR HER</strong><h1 style="font:28px Georgia,serif">New support request</h1><p style="font-size:14px;color:#685d62">Reference: <strong>${escapeHtml(ref)}</strong> · From: <strong>${escapeHtml(customerEmail)}</strong></p><p style="white-space:pre-wrap;background:#fcf6f2;padding:14px 16px;border-radius:12px">${escapeHtml(message)}</p><p><a style="display:inline-block;background:#703d50;color:white;padding:12px 20px;border-radius:24px;text-decoration:none" href="${adminUrl}">Open Print &amp; support inbox</a></p></div></div>`,
    },
    key,
  );
}

export async function onboardEmail({ email, name, code, plan, created }) {
  const customerEmail = String(email || "")
    .trim()
    .toLowerCase();
  if (
    !mailEnabled() ||
    !address.test(customerEmail) ||
    customerEmail.length > 254
  )
    return false;
  const displayName =
    name && name !== "Reader" ? String(name).trim() : "Dear Her reader";
  const access =
    plan === "premium"
      ? "Premium e-book access is open, including the full year, cards, reminders and daily check-ins."
      : "Your Free e-book is ready for reminders, the calendar, daily check-ins and January’s pages.";
  const url = created
    ? "https://dearher.africa/?reset=1"
    : "https://dearher.africa/?login=1";
  const label = created ? "Set password" : "Open my planner";
  const intro = created
    ? "Your physical planner now has a matching e-book. Enter this code on the password page within 15 minutes, then sign in to use reminders and the rest of the digital tools."
    : "Your physical planner is now linked to your Dear Her e-book. Sign in to use reminders, the calendar and daily check-ins.";
  const key = createHash("sha256")
    .update(
      "onboard:" +
        customerEmail +
        ":" +
        (created ? code || "new" : "existing") +
        ":" +
        plan,
    )
    .digest("hex");
  return sendResend(
    "onboard-customer",
    {
      to: [customerEmail],
      subject: created
        ? "Set up your Dear Her e-book"
        : "Your Dear Her e-book is ready",
      text: [
        created ? "Set up your e-book" : "Your e-book is ready",
        "Hello " + displayName + ".",
        intro,
        access,
        created && code ? code : "",
        label + " — " + url,
        "Dear Her",
      ]
        .filter(Boolean)
        .join("\n\n"),
      html: `<div style="background:#fcf6f2;padding:28px 16px;color:#402d34;font:16px/1.6 Arial,sans-serif"><div style="max-width:480px;margin:auto;background:white;padding:28px;border-radius:16px"><strong style="letter-spacing:3px;color:#865164">DEAR HER</strong><h1 style="font:28px Georgia,serif">${created ? "Set up your e-book" : "Your e-book is ready"}</h1><p>Hello ${escapeHtml(displayName)}.</p><p>${intro}</p><p>${access}</p>${created && code ? '<p style="font:16px monospace;word-break:break-all;background:#fcf6f2;padding:16px">' + escapeHtml(code) + "</p>" : ""}<p><a style="display:inline-block;background:#703d50;color:white;padding:12px 20px;border-radius:24px;text-decoration:none" href="${url}">${label}</a></p></div></div>`,
    },
    key,
  );
}
