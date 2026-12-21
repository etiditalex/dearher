import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { configured, endStaff, staffGoogleLogin } from "../staff.mjs";

const challenge = "dh_staff_google_nonce";
const reply = (body, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const options = (req) => ({
  path: "/admin/google",
  httpOnly: true,
  sameSite: "strict",
  secure: req.nextUrl.protocol === "https:",
});

export function GET(req) {
  if (!configured() || !process.env.GOOGLE_CLIENT_ID?.trim()) return reply({}, 503);
  const nonce = randomBytes(32).toString("hex");
  const res = reply({ nonce });
  res.cookies.set(challenge, nonce, { ...options(req), maxAge: 300 });
  return res;
}

export async function POST(req) {
  const origin = req.headers.get("origin");
  if (
    !["https://", "http://"].some(s => s + req.headers.get("host") === origin) ||
    req.headers.get("content-type") !== "application/json" ||
    !(Number(req.headers.get("content-length")) <= 13000)
  ) return reply({}, 403);
  try {
    const { credential } = await req.json();
    const token = await staffGoogleLogin(credential, req.cookies.get(challenge)?.value);
    if (!token)
      return reply({ error: "Use the authorised Google admin account or sign in with your staff password." }, 403);
    await endStaff(req.cookies.get("dh_staff")?.value);
    const res = reply({ to: "/admin" });
    res.cookies.set(challenge, "", { ...options(req), maxAge: 0 });
    res.cookies.set("dh_staff", token, {
      ...options(req), path: "/admin", secure: origin.startsWith("https:"), maxAge: 28800,
    });
    return res;
  } catch {
    return reply({ error: "Google sign-in is unavailable. Please try your staff password." }, 503);
  }
}
