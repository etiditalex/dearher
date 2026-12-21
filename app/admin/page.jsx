import { cookies } from "next/headers";
import { staff, configured } from "./staff.mjs";
import { overview } from "../storage.mjs";
import GoogleAccess from "../GoogleAccess.jsx";
import Dashboard from "./Dashboard";
import "./admin.css";
export const metadata = {
  title: "Dear Her | Administration",
  robots: { index: false, follow: false },
};
export default async function Admin({ searchParams }) {
  const actor = await staff((await cookies()).get("dh_staff")?.value),
    q = await searchParams;
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  if (!actor)
    return (
      <div className="dhAdmin staffGate">
        <form method="post" action="/admin/session">
          <h2>✦ Dear Her</h2>
          <h1>Admin sign in</h1>
          {configured() && clientId && (
            <>
              <GoogleAccess clientId={clientId} admin />
              <div className="staffDivider">or use your staff password</div>
            </>
          )}
          <input type="hidden" name="mode" value="login" />
          <label>
            Staff email
            <input type="email" autoComplete="username" name="email" required />
          </label>
          <label>
            Password
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              required
            />
          </label>
          {q.error && (
            <p role="alert">
              Unable to sign in. Check your credentials or try later.
            </p>
          )}
          <button disabled={!configured()}>Sign in</button>
          <p>
            {configured()
              ? "For authorised staff only"
              : "The owner must configure staff access first."}
          </p>
        </form>
      </div>
    );
  const { members, events } = await overview();
  return (
    <Dashboard
      actor={actor}
      members={members.map((m) => ({ ...m }))}
      events={events.map((e) => ({ ...e }))}
      notice={
        q.saved
          ? "Request processed."
          : q.stale
            ? "This request is no longer pending."
            : ""
      }
    />
  );
}
