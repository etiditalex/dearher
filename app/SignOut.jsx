"use client";

export default function SignOut({ className = "signoutBtn" }) {
  return (
    <form
      action="/account"
      method="post"
      onSubmit={() => {
        try {
          localStorage.removeItem("dh.offline");
        } catch {}
        if (typeof BroadcastChannel === "function")
          new BroadcastChannel("dearher").postMessage("logout");
      }}
    >
      <input type="hidden" name="mode" value="logout" />
      <button type="submit" className={className}>
        Sign out
      </button>
    </form>
  );
}
