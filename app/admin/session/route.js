import { NextResponse } from "next/server";
import { staff, staffLogin, endStaff } from "../staff.mjs";
import { review } from "../../storage.mjs";
export async function POST(req) {
  const origin = req.headers.get("origin");
  if (
    !origin ||
    origin === "null" ||
    new URL(origin).host !== req.headers.get("host") ||
    !req.headers
      .get("content-type")
      ?.startsWith("application/x-www-form-urlencoded")
  )
    return new Response(null, { status: 403 });
  const form = await req.formData(),
    get = (k) => String(form.get(k) || ""),
    old = req.cookies.get("dh_staff")?.value;
  const redirect = (suffix = "") =>
    new NextResponse(null, {
      status: 303,
      headers: { Location: "/admin" + suffix, "Cache-Control": "no-store" },
    });
  const options = {
    path: "/admin",
    httpOnly: true,
    sameSite: "strict",
    secure: origin.startsWith("https:"),
  };
  if (get("mode") === "login") {
    const token = await staffLogin(get("email"), get("password"));
    if (!token) return redirect("?error=1");
    await endStaff(old);
    const res = redirect();
    res.cookies.set("dh_staff", token, { ...options, maxAge: 28800 });
    return res;
  }
  if (get("mode") === "logout") {
    await endStaff(old);
    const res = redirect();
    res.cookies.set("dh_staff", "", { ...options, maxAge: 0 });
    return res;
  }
  const actor = await staff(old);
  if (!actor) return new Response(null, { status: 403 });
  const ok = await review(get("id"), get("decision"), actor);
  return redirect(ok ? "?saved=1" : "?stale=1");
}
