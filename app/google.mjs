import { createPublicKey, verify } from "node:crypto";
let keys = [],
  until = 0;
async function publicKeys() {
  if (Date.now() >= until) {
    const res = await fetch("https://www.googleapis.com/oauth2/v3/certs", {
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
      redirect: "error",
    });
    if (!res.ok) throw Error("Google keys unavailable");
    const age = Number(
      res.headers.get("cache-control")?.match(/max-age=(\d+)/)?.[1] ?? 300,
    );
    keys = (await res.json()).keys;
    until = Date.now() + Math.min(age, 21600) * 1000;
  }
  return keys;
}
export async function verifyGoogle(token, clientId, nonce, requireGoogleEmail = false) {
  if (!clientId || !nonce || typeof token !== "string" || token.length > 12000)
    return null;
  const parts = token.split(".");
  if (parts.length !== 3 || parts.some((p) => !/^[\w-]+$/.test(p))) return null;
  const [h, p, s] = parts;
  let header, claims;
  try {
    header = JSON.parse(Buffer.from(h, "base64url"));
    claims = JSON.parse(Buffer.from(p, "base64url"));
  } catch {
    return null;
  }
  if (header?.alg !== "RS256" || !header.kid || !claims) return null;
  const key = (await publicKeys()).find(
    (k) => k.kid === header.kid && k.kty === "RSA",
  );
  if (
    !key ||
    !verify(
      "RSA-SHA256",
      Buffer.from(h + "." + p),
      createPublicKey({ key, format: "jwk" }),
      Buffer.from(s, "base64url"),
    )
  )
    return null;
  const { iss, aud, azp, exp, iat, sub, email, email_verified, name } = claims;
  const now = Date.now() / 1000;
  if (
    !["accounts.google.com", "https://accounts.google.com"].includes(iss) ||
    aud !== clientId ||
    (azp && azp !== clientId) ||
    claims.nonce !== nonce ||
    !Number.isInteger(exp) ||
    exp <= now ||
    !Number.isInteger(iat) ||
    iat > now + 60 ||
    iat < now - 360 ||
    typeof sub !== "string" ||
    !/^[-\w]{1,255}$/.test(sub) ||
    email_verified !== true ||
    typeof email !== "string" ||
    email.length > 254 ||
    (requireGoogleEmail &&
      !email.toLowerCase().endsWith("@gmail.com") &&
      !(typeof claims.hd === "string" && claims.hd.trim())) ||
    !/^\S+@[^@\s]+\.\S+$/.test(email)
  )
    return null;
  return {
    sub,
    email: email.toLowerCase(),
    name:
      typeof name === "string" && name.trim()
        ? name.trim().slice(0, 60)
        : "Reader",
  };
}
