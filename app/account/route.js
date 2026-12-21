import { resetPassword, auth, logout, request, user } from "../storage.mjs";
import { mailEnabled, readerEmail } from "../mail.mjs";
import { after, NextResponse } from "next/server";
export async function POST(req) {
  const origin = req.headers.get("origin");
  if (
    !origin ||
    new URL(origin).host !== req.headers.get("host") ||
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
    if(get("destination")==="cards" && path.includes("error=")) path+="&cards=1";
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
    res.cookies.delete("dh_session");
    return res;
  }
  if (mode === "upgrade") {
    if (!(await user(old))) return redirect("/?login=1");
    await request(old);
    return redirect("/?plans=1");
  }
  if (["signup", "reset"].includes(mode) && get("password") !== get("confirm"))
    return redirect("/?error=mismatch" + (mode === "reset" ? "&reset=1" : ""));
  if (mode === "reset")
    return redirect(
      (await resetPassword(get("code"), get("password")))
        ? "/?login=1&updated=1"
        : "/?reset=1&error=invalid",
    );
  const token = await auth(mode, get("email"), get("password"), "Reader");
  if (!token || token === "limited")
    return redirect(
      "/?error=" +
        (token ? "limited" : "invalid") +
        (mode === "login" ? "&login=1" : ""),
    );
  if (mode === "signup" && mailEnabled()) {
    const email = get("email");
    after(async () => {
      await readerEmail("welcome", email);
    });
  }
  await logout(old);
  const res = redirect(get("destination")==="cards"?"/cards":mode === "signup" ? "/#1/0" : "/");
  res.cookies.set("dh_session", token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: origin.startsWith("https:"),
    maxAge: 604800,
  });
  return res;
}
