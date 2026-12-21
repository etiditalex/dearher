"use client";
import Script from "next/script";
import { useState, useEffect, useRef } from "react";
export default function GoogleAccess({
  clientId,
  link = false, returnToCards=false,
  admin = false,
  signedOut = false,
}) {
  const box = useRef(null),
    busy = useRef(false);
  const [ready, setReady] = useState(false),
    [message, setMessage] = useState(""),
    [linked, setLinked] = useState(false);
  useEffect(() => {
    if (!ready || linked) return;
    let stopped = false,
      observer,
      timer;
    const gis = window.google.accounts.id;
    async function start() {
      try {
        const endpoint = admin ? "/admin/google" : "/account/google";
        const response = await fetch(endpoint, { cache: "no-store" });
        if (!response.ok) throw Error();
        const { nonce } = await response.json();
        if (stopped) return;
        gis.initialize({
          client_id: clientId,
          nonce,
          auto_select: !admin && !link && !signedOut,
          callback: async ({ credential }) => {
            if (stopped || busy.current) return;
            busy.current = true;
            setMessage("Checking your Google account…");
            try {
              const r = await fetch(endpoint, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ credential, link }),
              });
              const data = await r.json();
              if (!r.ok) setMessage(data.error || "Refresh and try again.");
              else if (data.linked) setLinked(true);
              else window.location.replace(returnToCards?"/cards":data.to);
            } catch {
              setMessage("Could not connect. Please try again.");
            } finally {
              busy.current = false;
            }
          },
        });
        const el = box.current;
        let previous = 0;
        observer = new ResizeObserver(() => {
          const width = Math.min(400, el.clientWidth);
          if (width && width !== previous) {
            previous = width;
            el.replaceChildren();
            gis.renderButton(el, {
              type: "standard",
              theme: "outline",
              size: "large",
              shape: "pill",
              text: admin ? "signin_with" : "continue_with",
              width,
            });
          }
        });
        observer.observe(el);
        if (signedOut) gis.disableAutoSelect();
        else if (!admin && !link) gis.prompt();
        timer = setTimeout(() => {
          observer.disconnect();
          start();
        }, 270000);
      } catch {
        if (!stopped)
          setMessage("Google is unavailable. Please try again later.");
      }
    }
    start();
    return () => {
      stopped = true;
      clearTimeout(timer);
      observer?.disconnect();
      gis.cancel();
    };
  }, [admin, ready, clientId, link, signedOut, linked, returnToCards]);
  if (linked)
    return (
      <p role="status">Google connected. You can now sign in with Google.</p>
    );
  return (
    <div style={{ textAlign: "center", marginBlock: 12 }}>
      {link && <p>Connect Google using your reader email</p>}
      <Script
        src="https://accounts.google.com/gsi/client"
        onReady={() => setReady(true)}
        onError={() =>
          setMessage("Google could not load. Please try again later.")
        }
      />
      <div
        ref={box}
        style={{ maxWidth: 400, marginInline: "auto", minHeight: 40 }}
      />
      <div role="status">{message}</div>
    </div>
  );
}
