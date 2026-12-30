export const address = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
export const sender = () =>
  process.env.RESEND_FROM_EMAIL?.trim() || "hello@dearher.africa";
export const escapeHtml = (s) =>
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

export async function sendResend(kind, payload, idempotencyKey) {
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
