import { staff } from "../staff.mjs";
import { overview } from "../../storage.mjs";
export async function GET(req) {
  if (!(await staff(req.cookies.get("dh_staff")?.value)))
    return new Response(null, { status: 403 });
  const { members } = await overview();
  const safe = (v) =>
    '"' +
    String(v)
      .replace(/^[\s]*[=+@-]/, "'$&")
      .replaceAll('"', '""') +
    '"';
  const csv = [
    "Email,Membership,Joined",
    ...members.map((m) =>
      [m.email, m.plan, m.joined ? new Date(m.joined).toISOString() : ""]
        .map(safe)
        .join(","),
    ),
  ].join("\r\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": 'attachment; filename="dear-her-members.csv"',
      "Cache-Control": "no-store",
    },
  });
}
