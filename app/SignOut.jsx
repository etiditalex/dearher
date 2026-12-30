"use client";

import { sync } from "./actions.mjs";
import { clearSyncedPlanner } from "./launch.mjs";

export default function SignOut({ reader, className = "signoutBtn" }) {
  return (
    <form
      action="/account"
      method="post"
      onSubmit={async event => {
        event.preventDefault();
        try {
          const response = await fetch("/account", {
            method: "POST",
            body: new URLSearchParams({mode: "logout"}),
            cache: "no-store",
          });
          if (!response.ok || !new URL(response.url).searchParams.has("signedout")) throw Error();
        } catch {
          alert("Sign-out could not be confirmed. Reconnect and try again.");
          return;
        }
        try {
          localStorage.removeItem("dh.offline");
          if (typeof BroadcastChannel === "function") {
            const channel = new BroadcastChannel("dearher");
            channel.postMessage("logout");
            channel.close();
          }
        } finally {
          location.replace("/?login=1&signedout=1");
        }
      }}
    >
      <input type="hidden" name="mode" value="logout" />
      {reader && <button type="button" className={className} onClick={async e => {
        const form = e.currentTarget.form;
        if (!confirm("Remove synced planner entries, photos and cards from this browser and sign out? Your account copy will remain.")) return;
        try {
          const result = await sync(reader, "load");
          if (!clearSyncedPlanner(localStorage, reader, result.data)) {
            alert("Your browser copy could not be verified. Check Backup and sync before clearing it.");
            return;
          }
          form.requestSubmit();
        } catch {
          alert("Could not complete cleanup. Check your connection and browser storage.");
        }
      }}>Clear synced planner and sign out</button>}
      <button type="submit" className={className}>
        Sign out
      </button>
    </form>
  );
}
