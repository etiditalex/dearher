import { createHash } from "node:crypto";
import {
  resetPassword,
  auth,
  logout,
  request,
  user,
  attempt,
} from "../storage.mjs";
import { mailEnabled, readerEmail, upgradeRequestEmail } from "../mail.mjs";
import { after, NextResponse } from "next/server";
export async function POST(req) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (
    !origin ||
    !host ||
    !["https://", "http://"].some((s) => s + host === origin) ||
    !req.headers
      .get("content-type")
      ?.startsWith("application/x-www-form-urlencoded")
  )
    return new Response(null, { status: 403 });
  const form = await req.formData(),
    get = (k) => String(form.get(k) || "");
  const old = req.cookies.get("dh_session")?.value;
  const mode = get("mode");
  function redirect(path) {
    if (get("destination") === "cards" && path.includes("error="))
      path += "&cards=1";
    return new NextResponse(null, {
      status: 303,
      headers: { Location: path, "Cache-Control": "no-store" },
    });
  }
  if (mode === "recover") {
    if (!mailEnabled()) return redirect("/?reset=1");
    const email = get("email");
    after(async () => {
      await readerEmail("recovery", email);
    });
    return redirect("/?reset=1&sent=1");
  }
  if (mode === "logout") {
    await logout(old);
    const res = redirect("/?login=1&signedout=1");
    res.cookies.set("dh_session", "", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: origin.startsWith("https:"),
      maxAge: 0,
    });
    return res;
  }
  if (mode === "upgrade") {
    const member = await user(old);
    if (!member) return redirect("/?login=1");
    const requested = await request(old);
    if (requested && mailEnabled()) {
      after(async () => {
        await upgradeRequestEmail(member);
      });
    }
    return redirect("/?plans=1");
  }
  if (["signup", "reset"].includes(mode) && get("password") !== get("confirm"))
    return redirect(
      "/?error=mismatch" + (mode === "reset" ? "&reset=1" : "&signup=1"),
    );
  if (mode === "reset") {
    const ip =
      req.headers.get("x-vercel-forwarded-for") ||
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "local";
    if (
      (await attempt(
        "reset-" + createHash("sha256").update(ip).digest("hex"),
      )) > 10
    )
      return redirect("/?reset=1&error=limited");
    return redirect(
      (await resetPassword(get("code"), get("password")))
        ? "/?login=1&updated=1"
        : "/?reset=1&error=invalid",
    );
  }
  const name = get("name").trim().replace(/\s+/g, " ").slice(0, 60) || "Reader";
  const token = await auth(mode, get("email"), get("password"), name);
  if (!token || token === "limited")
    return redirect(
      "/?error=" +
        (token ? "limited" : "invalid") +
        (mode === "login" ? "&login=1" : "&signup=1"),
    );
  if (mode === "signup" && mailEnabled()) {
    const email = get("email");
    after(async () => {
      await readerEmail("welcome", email);
    });
  }
  await logout(old);
  const res = redirect(
    get("destination") === "cards"
      ? "/cards"
      : mode === "signup"
        ? "/#1/0"
        : "/",
  );
  res.cookies.set("dh_session", token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: origin.startsWith("https:"),
    maxAge: 604800,
  });
  return res;
}
