import { processReminder } from "./reminder-mail.mjs";
import { saveProfileName, updatePassword } from "./actions.mjs";
import GoogleAccess from "./GoogleAccess.jsx";
import { mailEnabled } from "./mail.mjs";
import Landing from "./Landing.jsx";
import Help from "./Help.jsx";
import Print from "./Print.jsx";
import { order } from "./order.mjs";
import "./access.css";
import { cookies } from "next/headers";
import { user } from "./storage.mjs";
import { edition } from "./accounts.mjs";
import { paidCopy, trialOpen } from "./trial.mjs";
import { latest } from "./vault.mjs";
import Planner from "./Planner.jsx";
import founder from "./founder.json";
import book from "./book.json";
async function reminderAction(input) {
  "use server";
  return processReminder((await cookies()).get("dh_session")?.value, input);
}
export default async function Page({ searchParams }) {
  const member = await user((await cookies()).get("dh_session")?.value);
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const q = await searchParams;
  if (member && !q.print && !q.help) {
    const accessible = edition(book, member.plan, member.joined);
    const trialEnded = !paidCopy(member.plan) && !trialOpen(member.joined);
    const initialCloud = await latest(member.id).catch(() => ({
      rev: 0,
      data: null,
    }));
    return (
      <Planner
        sendReminder={mailEnabled()?reminderAction:null}
        saveProfile={saveProfileName}
        changePassword={updatePassword}
        googleLink={
          clientId && !member.googleLinked ? (
            <GoogleAccess clientId={clientId} link />
          ) : null
        }
        member={{ ...member }}
        initialCloud={initialCloud}
        showPlans={!!q.plans || trialEnded}
        book={accessible}
        founder={{
          order: founder.order,
          viewBox: founder.viewBox,
          pages: founder.pages.map((svg, i) =>
            accessible[i].length > 1 ? svg : null,
          ),
        }}
      />
    );
  }
  if (!q.signup && !q.login && !q.reset && !q.error)
    return (
      <Landing
        signedIn={!!member}
        help={<Help defaultEmail={member?.email || ""} signedIn={!!member} />}
        printEdition={
          <Print submitOrder={order} defaultEmail={member?.email || ""} />
        }
      />
    );
  const automated = !!q.reset && mailEnabled(),
    recover = automated && !!q.request,
    reset = !!q.reset,
    login = !!q.login && !reset;
  const title = recover
    ? "Forgot password?"
    : reset
      ? "Reset password"
      : login
        ? "Log In"
        : "Sign Up";
  return (
    <main className={"access " + (login || reset ? "returning" : "joining")}>
      <section className="scene">
        <div className="photo" aria-hidden="true" />
        <blockquote>
          {login || reset
            ? "Return to your plans,"
            : "Give your dreams a place"}
          <br />
          <strong>
            {login || reset
              ? "your prayers and your progress."
              : "to grow, one day at a time."}
          </strong>
          <cite>– Dear Her, 2027</cite>
        </blockquote>
      </section>
      <section className="credentials">
        <div className="authbox">
          <a className="backHome" href="/">
            ← Dear Her
          </a>
          <h1>{title}</h1>
          {reset && (
            <p role="status">
              {recover
                ? "Enter your reader email to request a one-time code."
                : automated
                  ? q.sent
                    ? "If your email matches a reader account, look for a code in your inbox or spam folder. It expires in 15 minutes."
                    : "Enter the latest code from your email within 15 minutes."
                  : "Ask the Dear Her team for a one-time recovery code. It expires after 15 minutes."}
            </p>
          )}
          {q.updated && (
            <p role="status">
              Password updated. Log in to return to your planner.
            </p>
          )}
          <form method="post" action="/account">{q.cards && !reset && <input type="hidden" name="destination" value="cards"/>}
            <input
              type="hidden"
              name="mode"
              value={
                recover
                  ? "recover"
                  : reset
                    ? "reset"
                    : login
                      ? "login"
                      : "signup"
              }
            />
            {[
              ...(!login && !reset
                ? [["name", "Your name (optional)", "text", "name"]]
                : []),
              reset && !recover
                ? ["code", "Recovery code", "text", "one-time-code"]
                : ["email", "Your email", "email", "email"],
              [
                "password",
                login ? "Password" : "Password (10+ characters)",
                "password",
                login ? "current-password" : "new-password",
              ],
              ...(!login
                ? [["confirm", "Repeat password", "password", "new-password"]]
                : []),
            ]
              .filter(([name]) => !recover || name === "email")
              .map(([name, label, type, auto]) => (
                <label key={name} className="authfield">
                  <svg
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  >
                    {name === "name" ? (
                      <>
                        <circle cx="12" cy="8" r="4" />
                        <path d="M4 20c1.5-4 5-6 8-6s6.5 2 8 6" />
                      </>
                    ) : type === "email" ? (
                      <>
                        <rect x="2" y="4" width="20" height="16" rx="2" />
                        <path d="m2 5 10 8 10-8" />
                      </>
                    ) : (
                      <>
                        <circle cx="8" cy="16" r="6" />
                        <path d="M12 12 22 2m-5 5 4 4m-1-7 3 3" />
                      </>
                    )}
                  </svg>
                  <input
                    required={name !== "name"}
                    aria-label={label}
                    placeholder={label}
                    type={type}
                    name={name}
                    autoComplete={auto}
                    minLength={
                      name === "name" ? undefined : type === "password" ? 10 : 1
                    }
                    maxLength={
                      name === "name" ? 60 : type === "email" ? 254 : 128
                    }
                  />
                </label>
              ))}
            {q.error && (
              <p role="alert">
                {q.error === "mismatch"
                  ? "Passwords do not match. Please repeat your password."
                  : q.error === "limited"
                    ? "Too many attempts. Try again in 15 minutes."
                    : reset
                      ? "Check your recovery code or request a new one."
                      : login
                        ? "Check your email and password and try again."
                        : "Unable to register. Check your details or log in if you already have an account."}
              </p>
            )}
            <button className="authsubmit">
              {recover
                ? "Email me a code"
                : login || reset
                  ? title
                  : "Create free account"}
            </button>
          </form>
          {automated && (
            <a
              className="forgot"
              href={recover ? "/?reset=1" : "/?reset=1&request=1"}
            >
              {recover ? "I already have a code" : "Request a new code"}
            </a>
          )}
          {login && (
            <a
              className="forgot"
              href={mailEnabled() ? "/?reset=1&request=1" : "/?reset=1"}
            >
              Forgot password?
            </a>
          )}
          {!reset && clientId && (
            <>
              {" "}
              <div className="divide">or</div>
              <GoogleAccess
                returnToCards={!!q.cards}
                clientId={clientId}
                signedOut={!!q.signedout || !!q.error}
              />
            </>
          )}
          <p className="switch">
            {reset
              ? "Remember your password?"
              : login
                ? "New to Dear Her?"
                : "Already a member?"}{" "}
            <a href={(login ? "/?signup=1" : "/?login=1")+(q.cards?"&cards=1":"")}>
              {login ? "Sign Up" : "Log In"}
            </a>
          </p>
        </div>
      </section>
    </main>
  );
}
