"use client";
import { useRef, useState, useEffect } from "react";
import { RefreshCw, Maximize2, LockKeyhole, X } from "lucide-react";
const months =
  "January February March April May June July August September October November December".split(
    " ",
  );
export default function Deck({ month, premium, reader, title, images, copy }) {
  const [embedded, setEmbedded] = useState(false);
  const [noted, setNoted] = useState({});
  useEffect(() => { setEmbedded(window.self !== window.top); }, []);
  const [side, flip] = useState(0),
    dialog = useRef(null);
  const [note, write] = useState(""),
    [status, report] = useState("");
  const prefix = "dearher:cards:2027:" + reader + ":";
  const key = prefix + month;
  const open = images.length > 0;
  useEffect(() => {
    if (!reader) return;
    try {
      const found = {};
      for (let i = 1; i <= 12; i++) {
        if (localStorage.getItem(prefix + i)?.trim()) found[i] = true;
      }
      setNoted(found);
      if (open) {
        write(localStorage.getItem(key) || "");
        report("Saved here. Open your planner to sync if enabled.");
      }
    } catch {
      if (open)
        report("Browser storage unavailable. Copy your words before leaving.");
    }
  }, [reader, prefix, key, open]);
  useEffect(()=>{
    const refresh=e=>{
      if(e.key===key)write(e.newValue||"");
      if(e.key?.startsWith(prefix)){
        const n=Number(e.key.slice(prefix.length));
        if(n>=1&&n<=12)setNoted(old=>({...old,[n]:Boolean(e.newValue?.trim())}));
      }
    };
    window.addEventListener("storage",refresh);
    return ()=>window.removeEventListener("storage",refresh);
  },[key,prefix]);
  function save(e) {
    const value = e.target.value;
    write(value);
    setNoted((old) => ({ ...old, [month]: Boolean(value.trim()) }));
    try {
      localStorage.setItem(key,value);
      report("Saved here. Open your planner to sync if enabled.");
    } catch {
      report("Not saved. Copy your words before leaving.");
    }
  }
  const face = open ? (
    <img src={images[side]} alt={copy[side].join(" ")} />
  ) : null;
  return (
    <div className="monthly">
      {!embedded && <div className="mcTop">
        <a href="/">DEAR HER</a>
        <div className="mcTopLinks">
          {reader && !premium && <a href="/?plans=1">Membership</a>}
          <a href={reader ? "/" : "/?login=1&cards=1"}>
            {reader ? "Open planner ↗" : "Sign in ↗"}
          </a>
        </div>
      </div>}
      <main>
        <small>2027 &nbsp; / &nbsp; COLLECTION</small>
        <h1>Monthly Cards</h1>
        <div className="mcGrid">
          <div>
            {open ? (
              <>
                <button
                  className="mcMat"
                  aria-label={
                    side ? "Show front" : "Flip to illustrated prompt"
                  }
                  onClick={() => flip(1 - side)}
                >
                  {face}
                </button>
                <div className="mcTools">
                  <button onClick={() => flip(1 - side)}>
                    <RefreshCw />
                    {side ? "Show front" : "Flip card"}
                  </button>
                  <button onClick={() => dialog.current.showModal()}>
                    <Maximize2 />
                    Enlarge
                  </button>
                </div>
                <dialog
                  ref={dialog}
                  aria-label="Enlarged card"
                  onClick={(e) => {
                    if (e.target === e.currentTarget) dialog.current.close();
                  }}
                >
                  <button onClick={() => dialog.current.close()}>
                    <X /> Close
                  </button>
                  {face}
                </dialog>
                <details>
                  <summary>Read as text</summary>
                  {copy[0].slice(3).join(" ")}
                  <p>{copy[1][1]}</p>
                </details>
              </>
            ) : (
              <div className="mcMat mcLocked">
                <LockKeyhole />
                <h2>{title}</h2>
                <p>Premium includes all twelve cards.</p>
                <a
                  className="mcLink"
                  target="_top" href={reader ? "/?plans=1" : "/?signup=1&cards=1"}
                >
                  {reader ? "View Premium" : "Sign up free"}
                </a>
                <a href="/cards">Return to January</a>
              </div>
            )}
          </div>
          <div className="mcPanel">
            <small>
              {months[month - 1]} &nbsp; / &nbsp;{" "}
              {String(month).padStart(2, "0")} of 12
            </small>
            <h2>{title}</h2>
            <div className="mcMonths" aria-label="Choose a month">
              {months.map((name, i) => (
                <a
                  key={name}
                  href={"/cards?month=" + (i + 1)}
                  className={
                    (noted[i + 1] ? "mcNoted " : "") +
                    (!premium && i ? "mcPro" : "")
                  }
                  aria-label={name + (!premium && i ? " Premium" : "")}
                  aria-current={month === i + 1 ? "page" : undefined}
                >
                  {name.slice(0, 3)}
                </a>
              ))}
            </div>
            {!premium && (
              <p>January is free. February to December are Premium.</p>
            )}
            {open && (
              <>
                <label htmlFor={reader ? "reflection" : undefined}>
                  {copy[1][1]}
                </label>
                {reader ? (
                  <>
                    <textarea
                      id="reflection"
                      rows={4}
                      value={note}
                      onChange={save}
                      placeholder="Write your thoughts…"
                    />
                    <div role="status">{status}</div>
                  </>
                ) : (
                  <>
                    <p>Keep a monthly reflection alongside each card.</p>
                    <a className="mcLink" target="_top" href="/?signup=1&cards=1">
                      Sign up free
                    </a>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
