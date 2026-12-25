import { cookies } from "next/headers";
import { staff } from "./staff.mjs";
import { memberByEmail, onboardReader, recoveryCode } from "../storage.mjs";
import { onboardEmail } from "../mail.mjs";

const inviteCookie = {
  path: "/admin",
  httpOnly: true,
  sameSite: "strict",
  maxAge: 120,
};

export async function readInvite() {
  const raw = (await cookies()).get("dh_invite")?.value;
  if (!raw) return null;
  try {
    const invite = JSON.parse(raw);
    if (!invite?.email) return null;
    return invite;
  } catch {
    return null;
  }
}

export async function clearInvite() {
  (await cookies()).set("dh_invite", "", { ...inviteCookie, maxAge: 0 });
}

export async function runOnboard(form) {
  const actor = await staff((await cookies()).get("dh_staff")?.value);
  if (!actor) return { error: "auth" };
  const email = String(form.get("email") || "");
  const name = String(form.get("name") || "");
  const plan = String(form.get("plan") || "free");
  if (plan === "premium" && form.get("confirmPremium") !== "yes")
    return { error: "Confirm Premium e-book access before onboarding." };
  const result = await onboardReader({ email, name, plan, actor }).catch(() => ({
    error: "Unable to onboard this buyer. Please retry.",
  }));
  if (result.error) return result;
  let code = null;
  if (result.created) {
    try {
      code = await recoveryCode(result.email);
    } catch {
      code = null;
    }
  }
  const mailed = await onboardEmail({
    email: result.email,
    name: result.name,
    code,
    plan: result.plan,
    created: result.created,
  }).catch(() => false);
  if (result.created && code && !mailed)
    (await cookies()).set(
      "dh_invite",
      JSON.stringify({
        email: result.email,
        code,
        plan: result.plan,
        created: true,
      }),
      {
        ...inviteCookie,
        secure: process.env.NODE_ENV === "production",
      },
    );
  return { ...result, mailed, code: mailed ? null : code };
}

export async function buyersWithAccounts(orders) {
  return Promise.all(
    orders.map(async (order) => ({
      ...order,
      member: order.email ? await memberByEmail(order.email) : null,
    })),
  );
}
