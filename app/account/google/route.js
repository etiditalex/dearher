import { randomBytes } from "node:crypto";
import { mailEnabled, readerEmail } from "../../mail.mjs";
import { after, NextResponse } from "next/server";
import { verifyGoogle } from "../../google.mjs";
import { googleReader, user } from "../../storage.mjs";
const client = () => process.env.GOOGLE_CLIENT_ID?.trim();
const reply = (body, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const cookie = "dh_google_nonce";
const options = { httpOnly: true, sameSite: "strict", path: "/account/google" };
export function GET(req) {
  if (!client()) return reply({}, 503);
  const nonce = randomBytes(32).toString("hex");
  const res = reply({ nonce });
  res.cookies.set(cookie, nonce, {
    ...options,
    maxAge: 300,
    secure: req.nextUrl.protocol === "https:",
  });
  return res;
}
export async function POST(req) {
  const origin = req.headers.get("origin");
  if (
    !client() ||
    !origin ||
    !["https://", "http://"].some(
      (s) => s + req.headers.get("host") === origin,
    ) ||
    req.headers.get("content-type") !== "application/json" ||
    !(Number(req.headers.get("content-length")) <= 13000)
  )
    return reply({}, 403);
  try {
    const { credential, link } = await req.json();
    const identity = await verifyGoogle(
      credential,
      client(),
      req.cookies.get(cookie)?.value,
    );
    if (!identity)
      return reply(
        { error: "Google sign-in expired or failed. Refresh and try again." },
        401,
      );
    const member = await user(req.cookies.get("dh_session")?.value);
    if (Boolean(member) !== link)
      return reply({ error: "Your session changed. Refresh this page." }, 409);
    const result = await googleReader(identity, member);
    if (!result)
      return reply(
        {
          error: link
            ? "Choose the same Google email as your reader account."
            : "Sign in with your password first, then connect Google under Membership.",
        },
        409,
      );
    if (result.created && mailEnabled())
      after(async () => {
        await readerEmail("welcome", identity.email);
      });
    const res = reply({
      linked: result.linked,
      to: result.created ? "/#1/0" : "/",
    });
    res.cookies.set(cookie, "", { ...options, maxAge: 0 });
    if (result.token)
      res.cookies.set("dh_session", result.token, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: origin.startsWith("https:"),
        maxAge: 604800,
      });
    return res;
  } catch {
    return reply(
      { error: "Google sign-in is temporarily unavailable. Try again later." },
      503,
    );
  }
}
