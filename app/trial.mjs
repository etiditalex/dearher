export const TRIAL_MS = 7 * 24 * 60 * 60 * 1000;

export function trialOpen(joined, now = Date.now()) {
  const start = Number(joined);
  if (!Number.isFinite(start) || start <= 0) return true;
  return now < start + TRIAL_MS;
}

export function paidCopy(plan) {
  return plan === "premium";
}

export function readerPlan(member) {
  if (!member) return "free";
  if (member.plan === "premium") return "premium";
  if (!trialOpen(member.joined)) return "expired";
  return member.plan === "pending" ? "pending" : "free";
}

export function trialDaysLeft(joined, now = Date.now()) {
  const start = Number(joined);
  if (!Number.isFinite(start) || start <= 0) return 7;
  return Math.max(0, Math.ceil((start + TRIAL_MS - now) / 86400000));
}
