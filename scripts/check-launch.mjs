import { detectAIProvider } from "../app/ai-provider.mjs";
import { mailEnabled } from "../app/mail.mjs";
const env = process.env;
const checks = {
  "Persistent storage configuration": env.DEARHER_STORAGE === "supabase"
    ? env.SUPABASE_URL?.startsWith("https://") && env.SUPABASE_SERVICE_ROLE_KEY
    : !env.VERCEL && env.DEARHER_DB && env.DEARHER_DB !== ":memory:",
  "Recovery and reminder email": mailEnabled(),
  "Staff login": env.DH_ADMIN_EMAIL && env.DH_ADMIN_HASH,
  "Google sign-in": env.GOOGLE_CLIENT_ID,
  "AI provider": detectAIProvider(),
};
for (const [name, configured] of Object.entries(checks)) {
  console.log(configured ? "Configured" : "Check required", name);
  if (!configured) process.exitCode = 1;
}

console.log("Verify delivery, backups, manual approval and login on the deployed site.");
