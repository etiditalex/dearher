import { randomBytes, createHash } from "node:crypto";
import { appendFileSync, existsSync } from "node:fs";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const [cmd, email] = process.argv.slice(2);
if (cmd === "setup-admin") {
  if (!/^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]+$/i.test(email || ""))
    throw Error("Enter the staff email");
  if (process.env.DH_ADMIN_EMAIL || process.env.DH_ADMIN_HASH)
    throw Error("Staff access already configured");
  const password = randomBytes(24).toString("base64url");
  appendFileSync(
    ".env.local",
    "\nDH_ADMIN_EMAIL=" +
      email +
      "\nDH_ADMIN_HASH=" +
      createHash("sha256").update(password).digest("hex") +
      "\n",
    { mode: 0o600 },
  );
  console.log(
    "Save this staff password in your password manager. It will only appear once.\n" +
      password,
  );
  process.exit(0);
}
const { overview, review, recoveryCode, api, cloud } =
  await import("./app/storage.mjs");
if (cmd === "recovery" && email) console.log(await recoveryCode(email));
else if (cmd === "pending")
  console.table(
    (await overview()).members
      .filter((m) => m.plan === "pending")
      .map(({ email, name }) => ({ email, name })),
  );
else if (cmd === "approve" && email) {
  const row = (await overview()).members.find(
    (m) => m.email === email.trim().toLowerCase(),
  );
  if (!row || !(await review(row.id, "premium", "Owner CLI")))
    throw Error("No pending request");
  console.log("Premium activated");
} else if (cmd === "migrate-readers" && cloud()) {
  const { db } = await import("./app/accounts.mjs");
  const rows = db()
    .prepare(
      "select id,email,name,plan,joined,google_sub,salt,lower(hex(password)) as password from users",
    )
    .all();
  for (const row of rows)
    await api(
      "dh_users?on_conflict=id",
      "POST",
      row,
      "resolution=ignore-duplicates",
    );
  const imported = (await overview()).members;
  if (
    !rows.every((r) =>
      imported.some(
        (m) => m.id === r.id && m.email === r.email && m.plan === r.plan,
      ),
    )
  )
    throw Error("Verify migration before switching users");
  console.log("Reader IDs and membership verified:", rows.length);
} else
  throw Error(
    "Use setup-admin EMAIL, pending, approve EMAIL, recovery EMAIL or migrate-readers",
  );
