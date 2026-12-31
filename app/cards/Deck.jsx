"use client";
import { useRef, useState, useEffect } from "react";
import {
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Eraser,
  Flower2,
  GalleryVerticalEnd,
  Heart,
  House,
  Images,
  Leaf,
  LockKeyhole,
  Mail,
  Maximize2,
  Menu,
  Notebook,
  Palette,
  PenLine,
  Printer,
  Star,
  Undo2,
  Eye,
  X,
} from "lucide-react";
import { months as monthPages } from "../planner.mjs";
import { paidCopy, trialOpen } from "../trial.mjs";
import { saveCardEntry } from "../actions.mjs";
import Assistant from "../Assistant.jsx";
import {
  CARD_BRUSHES,
  CARD_LAYOUT,
  CARD_PALETTE,
} from "./card-layout.mjs";
import { isPhoneWrite, MobileWriteSheet } from "../MobileWrite.jsx";
import SignOut from "../SignOut.jsx";

const digest = async (s) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)),
    ),
  ).join(".");

const months =
  "January February March April May June July August September October November December".split(
    " ",
  );

function InteractiveCardBack({
  src,
  alt,
  prompt,
  note,
  onNote,
  art,
  onCommitArt,
  onStartStroke,
  color,
  brush,
  erasing,
  reader,
  inputId,
  sample = false,
}) {
  const canvasRef = useRef(null);
  const [phoneWrite, setPhoneWrite] = useState(false);
  const openPhoneWrite = (event) => {
    if (sample || !isPhoneWrite()) return;
    event.preventDefault();
    event.currentTarget?.blur?.();
    setPhoneWrite(true);
  };

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, c.width, c.height);
    if (!art) return;
    let cancelled = false;
    const im = new Image();
    im.onload = () => {
      if (!cancelled) {
        ctx.clearRect(0, 0, c.width, c.height);
        ctx.drawImage(im, 0, 0, c.width, c.height);
      }
    };
    im.src = art;
    return () => {
      cancelled = true;
    };
  }, [art]);

  function draw(e, startStroke) {
    if (!reader || sample) return;
    const c = e.currentTarget;
    const r = c.getBoundingClientRect();
    const ctx = c.getContext("2d");
    const x = ((e.clientX - r.left) * c.width) / r.width;
    const y = ((e.clientY - r.top) * c.height) / r.height;
    ctx.globalCompositeOperation = erasing ? "destination-out" : "source-over";
    ctx.lineWidth = erasing ? brush * 1.8 : brush;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = color;
    if (startStroke) {
      onStartStroke();
      c.setPointerCapture(e.pointerId);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 0.1, y);
      ctx.stroke();
    } else if (c.hasPointerCapture(e.pointerId)) {
      ctx.lineTo(x, y);
      ctx.stroke();
    }
  }

  function finishStroke(e) {
    if (!reader || sample) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    onCommitArt(e.currentTarget.toDataURL("image/png"));
  }

  return (
    <div className="mcStage">
      <img src={src} alt={alt} draggable={false} />
      <canvas
        ref={canvasRef}
        className="mcCanvas"
        width={CARD_LAYOUT.canvas.w}
        height={CARD_LAYOUT.canvas.h}
        aria-label="Colouring canvas for monthly illustration"
        style={{
          left: CARD_LAYOUT.canvas.left + "%",
          top: CARD_LAYOUT.canvas.top + "%",
          width: CARD_LAYOUT.canvas.width + "%",
          height: CARD_LAYOUT.canvas.height + "%",
        }}
        onPointerDown={(e) => draw(e, true)}
        onPointerMove={(e) => draw(e, false)}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
      />
      {reader && (
        <textarea
          id={inputId}
          className="mcLineInput"
          aria-label={prompt}
          placeholder="Write your thoughts…"
          value={note}
          readOnly={sample}
          onChange={onNote}
          onPointerDown={openPhoneWrite}
          onFocus={openPhoneWrite}
          style={{
            left: CARD_LAYOUT.lines.left + "%",
            top: CARD_LAYOUT.lines.top + "%",
            width: CARD_LAYOUT.lines.width + "%",
            height: CARD_LAYOUT.lines.height + "%",
            "--step": CARD_LAYOUT.lines.stepCqw + "cqw",
          }}
        />
      )}
      {phoneWrite && (
        <MobileWriteSheet
          label={prompt}
          value={note}
          placeholder="Write your thoughts…"
          onChange={(value) => onNote({ target: { value } })}
          onClose={() => setPhoneWrite(false)}
        />
      )}
    </div>
  );
}

export default function Deck({
  month,
  premium,
  reader,
  member,
  title,
  images,
  copy,
  initialNote = "",
  initialArt = "",
  initialNoted = {},
  sample = false,
}) {
  const [openMenu, toggle] = useState(false);
  const [noted, setNoted] = useState(initialNoted);
  const [view, setView] = useState("spread");
  useEffect(() => {
    const sync = () => {
      if (window.innerWidth <= 820)
        setView((current) => (current === "spread" ? "front" : current));
    };
    sync();
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, []);
  const [zoomSide, setZoomSide] = useState(1);
  const [note, write] = useState(initialNote);
  const [art, setArt] = useState(initialArt);
  const [status, report] = useState(
    sample
      ? "Sample copy · read only"
      : initialNote || initialArt
        ? "Saved to cloud"
        : "Cloud sync ready",
  );
  const [color, pick] = useState(CARD_PALETTE[0][0]);
  const [brush, setBrush] = useState(CARD_BRUSHES[1][0]);
  const [erasing, setErasing] = useState(false);
  const [history, setHistory] = useState([]);
  const [profileName, setProfileName] = useState(
    member?.name && member.name !== "Reader" ? member.name : "",
  );
  const dialog = useRef(null);
  const drawer = useRef(null);
  const menuButton = useRef(null);
  const syncTimer = useRef(null);
  const pendingPatch = useRef(null);
  const syncing = useRef(false);

  const plannerKey = "dearher.2027." + reader;
  const prefix = "dearher:cards:2027:" + reader + ":";
  const artPrefix = prefix + "art:";
  const key = prefix + month;
  const artKey = artPrefix + month;
  const open = images.length > 0;
  const promptText = copy[1]?.[1] || "Monthly reflection";
  const pending = member?.plan === "pending";
  const paid = paidCopy(member?.plan) || premium;
  const trialEnded = !paid && !trialOpen(member?.joined);
  useEffect(() => {
    document.body.classList.toggle("dhUnpaidCopy", !paid);
    return () => document.body.classList.remove("dhUnpaidCopy");
  }, [paid]);
  const m = premium ? month - 1 : 0;
  const printCopy = () => {
    if (!paid) {
      location.href = "/?plans=1";
      return;
    }
    window.print();
  };
  const start = monthPages[m];
  const plannerUrl = (n, j = m) =>
    (sample ? "/sample#" : "/#") + n + "/" + j;
  const cardsUrl = (n) =>
    (sample ? "/sample/cards?month=" : "/cards?month=") + n;
  const firstName = profileName?.trim().split(/\s+/)[0];

  async function mirrorPlannerCache(patch, rev) {
    try {
      const raw = localStorage.getItem(plannerKey);
      if (!raw) return;
      const obj = JSON.parse(raw);
      if (typeof patch.note === "string") obj["card" + month] = patch.note;
      if (typeof patch.art === "string") obj["cardArt" + month] = patch.art;
      const nextText = JSON.stringify(obj);
      localStorage.setItem(plannerKey, nextText);
      if (rev && crypto?.subtle) {
        const base = JSON.parse(
          localStorage.getItem(plannerKey + ".base") || "{}",
        );
        if ((base.rev || 0) === rev - 1) {
          localStorage.setItem(
            plannerKey + ".base",
            JSON.stringify({ rev, hash: await digest(nextText) }),
          );
        }
      }
    } catch {}
  }

  async function flushCloudSync() {
    if (!reader || !open || !pendingPatch.current || syncing.current) return;
    try {
      if (localStorage.getItem(plannerKey + ".sync") === "no") {
        pendingPatch.current = null;
        report("Saved on this browser");
        return;
      }
    } catch {}
    if (!navigator.onLine) {
      report("Offline · saved on this browser");
      return;
    }
    const patch = pendingPatch.current;
    pendingPatch.current = null;
    syncing.current = true;
    report("Saving to cloud…");
    try {
      const res = await saveCardEntry(month, patch);
      if (res?.error) {
        pendingPatch.current = { ...patch, ...(pendingPatch.current || {}) };
        report(res.error);
      } else {
        try {
          if (typeof patch.note === "string" && !pendingPatch.current?.note)
            localStorage.removeItem(key + ":dirty");
          if (typeof patch.art === "string" && pendingPatch.current?.art === undefined)
            localStorage.removeItem(artKey + ":dirty");
        } catch {}
        await mirrorPlannerCache(patch, res?.rev);
        report(pendingPatch.current ? "Saving to cloud…" : "Saved to cloud");
      }
    } catch {
      pendingPatch.current = { ...patch, ...(pendingPatch.current || {}) };
      report("Sync paused · saved on this browser");
    } finally {
      syncing.current = false;
      if (pendingPatch.current && navigator.onLine) {
        clearTimeout(syncTimer.current);
        syncTimer.current = setTimeout(flushCloudSync, 600);
      }
    }
  }

  function queueCloudSync(patch, immediate = false) {
    if (!reader || !open) return;
    try {
      if (localStorage.getItem(plannerKey + ".sync") === "no") {
        report("Saved on this browser");
        return;
      }
    } catch {}
    pendingPatch.current = { ...(pendingPatch.current || {}), ...patch };
    clearTimeout(syncTimer.current);
    if (!navigator.onLine) {
      report("Offline · saved on this browser");
      return;
    }
    report("Saving to cloud…");
    if (immediate) flushCloudSync();
    else syncTimer.current = setTimeout(flushCloudSync, 700);
  }

  useEffect(() => {
    if (!openMenu) return;
    const desktop = matchMedia("(min-width: 1051px)");
    const closeOnResize = () => {
      if (desktop.matches) toggle(false);
    };
    desktop.addEventListener("change", closeOnResize);
    drawer.current?.querySelector("button")?.focus();
    return () => {
      desktop.removeEventListener("change", closeOnResize);
      menuButton.current?.focus({ preventScroll: true });
    };
  }, [openMenu]);

  useEffect(() => {
    if (sample || !member?.expires) return;
    const expire = () => {
      if (Date.now() >= member.expires) {
        try {
          localStorage.removeItem("dh.offline");
        } catch {}
        location.replace("/?login=1");
      }
    };
    const timer = setInterval(expire, 30000);
    const channel =
      typeof BroadcastChannel === "function"
        ? new BroadcastChannel("dearher")
        : null;
    if (channel) channel.onmessage = () => location.reload();
    return () => {
      clearInterval(timer);
      channel?.close();
    };
  }, [member?.expires, sample]);

  useEffect(() => {
    setHistory([]);
    if (!reader) return;
    if (sample) {
      write(initialNote);
      setArt(initialArt);
      setNoted(initialNoted);
      report("Sample copy · read only");
      return;
    }
    try {
      const savedPlanner = JSON.parse(localStorage.getItem(plannerKey) || "{}");
      if (savedPlanner["1-0"]?.trim()) setProfileName(savedPlanner["1-0"]);
      const syncDisabled = localStorage.getItem(plannerKey + ".sync") === "no";
      const found = { ...initialNoted };
      for (let i = 1; i <= 12; i++) {
        if (
          localStorage.getItem(prefix + i)?.trim() ||
          localStorage.getItem(artPrefix + i)
        ) {
          found[i] = true;
        }
      }
      setNoted(found);
      if (open) {
        const localNote = localStorage.getItem(key);
        const localArt = localStorage.getItem(artKey);
        const noteDirty = localStorage.getItem(key + ":dirty") === "1";
        const artDirty = localStorage.getItem(artKey + ":dirty") === "1";
        const legacyNote = !initialNote && Boolean(localNote?.trim());
        const legacyArt = !initialArt && Boolean(localArt);
        const resolvedNote =
          noteDirty || legacyNote ? localNote || "" : initialNote;
        const resolvedArt =
          artDirty || legacyArt ? localArt || "" : initialArt;
        write(resolvedNote);
        setArt(resolvedArt);
        if (!noteDirty && !legacyNote) localStorage.setItem(key, initialNote);
        if (!artDirty && !legacyArt) {
          if (initialArt) localStorage.setItem(artKey, initialArt);
          else localStorage.removeItem(artKey);
        }
        const toUpload = {};
        if (!syncDisabled && (noteDirty || legacyNote))
          toUpload.note = resolvedNote;
        if (!syncDisabled && (artDirty || legacyArt))
          toUpload.art = resolvedArt;
        if (Object.keys(toUpload).length) {
          queueCloudSync(toUpload, true);
        } else {
          report(
            syncDisabled
              ? "Saved on this browser"
              : resolvedNote || resolvedArt
                ? "Saved to cloud"
                : "Cloud sync ready",
          );
        }
      }
    } catch {
      if (open) {
        report("Browser storage unavailable. Changes sync to cloud.");
      }
    }
    const onHidden = () => {
      if (document.hidden) flushCloudSync();
    };
    const onOnline = () => flushCloudSync();
    document.addEventListener("visibilitychange", onHidden);
    window.addEventListener("online", onOnline);
    return () => {
      clearTimeout(syncTimer.current);
      document.removeEventListener("visibilitychange", onHidden);
      window.removeEventListener("online", onOnline);
    };
  }, [reader, plannerKey, prefix, artPrefix, key, artKey, open, initialNote, initialArt, sample, initialNoted]);

  useEffect(() => {
    if (sample) return;
    const refresh = (e) => {
      if (e.key === key) write(e.newValue || "");
      if (e.key === artKey) setArt(e.newValue || "");
      if (e.key?.startsWith(artPrefix)) {
        const n = Number(e.key.slice(artPrefix.length));
        if (n >= 1 && n <= 12) {
          setNoted((old) => ({
            ...old,
            [n]: Boolean(
              e.newValue || localStorage.getItem(prefix + n)?.trim(),
            ),
          }));
        }
      } else if (e.key?.startsWith(prefix)) {
        const n = Number(e.key.slice(prefix.length));
        if (n >= 1 && n <= 12) {
          setNoted((old) => ({
            ...old,
            [n]: Boolean(
              e.newValue?.trim() || localStorage.getItem(artPrefix + n),
            ),
          }));
        }
      }
    };
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [key, artKey, prefix, artPrefix, sample]);

  function saveNote(e) {
    if (sample) return;
    const value = e.target.value;
    write(value);
    setNoted((old) => ({ ...old, [month]: Boolean(value.trim() || art) }));
    try {
      localStorage.setItem(key, value);
      localStorage.setItem(key + ":dirty", "1");
    } catch {}
    mirrorPlannerCache({ note: value });
    queueCloudSync({ note: value }, false);
  }

  function persistArt(nextArt) {
    if (sample) return;
    setArt(nextArt);
    setNoted((old) => ({ ...old, [month]: Boolean(note.trim() || nextArt) }));
    try {
      if (nextArt) localStorage.setItem(artKey, nextArt);
      else localStorage.removeItem(artKey);
      localStorage.setItem(artKey + ":dirty", "1");
    } catch {}
    mirrorPlannerCache({ art: nextArt });
    queueCloudSync({ art: nextArt }, true);
  }

  function pushHistory() {
    setHistory((old) => [...old.slice(-14), art || ""]);
  }

  function undoArt() {
    if (!history.length) return;
    const previous = history.at(-1);
    setHistory((old) => old.slice(0, -1));
    persistArt(previous);
  }

  function clearArt() {
    if (!art && !history.length) return;
    if (!confirm("Clear your colouring on this card?")) return;
    pushHistory();
    persistArt("");
  }

  function openZoom(sideIndex) {
    setZoomSide(sideIndex);
    dialog.current?.showModal();
  }

  const navGroups = [
    [
      "Start",
      [
        ["Home", plannerUrl(0), House, false, false],
        sample
          ? ["My planner", "/", Eye, false, false]
          : ["Filled 2027 sample", "/sample", Eye, false, false],
        ["My vision", plannerUrl(4), Images, false, false],
        ["Year at a glance", plannerUrl(5), CalendarDays, false, false],
        ["Life areas", plannerUrl(6), Leaf, false, false],
      ],
    ],
    [
      "Monthly rhythm",
      [
        ["Monthly planner", plannerUrl(start), BookOpen, false, false],
        ["Reflections", plannerUrl(start + 3), PenLine, false, false],
        ["Monthly Cards", cardsUrl(month), GalleryVerticalEnd, true, false],
        ["Colouring pages", plannerUrl(24), Palette, false, !premium],
      ],
    ],
    [
      "Journal & closing",
      [
        ["Letters", plannerUrl(3), Mail, false, false],
        ["Notes & dreams", plannerUrl(66), Notebook, false, !premium],
        ["Year in review", plannerUrl(64), Star, false, !premium],
        ["Founder’s letter", plannerUrl(68), Heart, false, false],
      ],
    ],
  ];

  const dockItems = [
    ["Home", plannerUrl(0), House, false],
    ["Vision", plannerUrl(4), Images, false],
    ["Planner", plannerUrl(start), BookOpen, false],
    ["Cards", cardsUrl(month), GalleryVerticalEnd, true],
    ["Journal", plannerUrl(start + 3), PenLine, false],
  ];

  const showFront = view === "spread" || view === "front";
  const showBack = view === "spread" || view === "back";

  const colourToolbar = open && reader && !sample && (
    <div className="mcSketchTools">
      <div className="mcSketchGroup" role="group" aria-label="Colours">
        {CARD_PALETTE.map(([c, label]) => (
          <button
            type="button"
            key={c}
            className="mcSwatch"
            aria-pressed={!erasing && color === c}
            aria-label={"Paint " + label}
            title={label}
            style={{ background: c }}
            onClick={() => {
              setErasing(false);
              pick(c);
            }}
          >
            {!erasing && color === c ? "✓" : ""}
          </button>
        ))}
      </div>
      <div className="mcSketchGroup" role="group" aria-label="Brush size">
        {CARD_BRUSHES.map(([n, label]) => (
          <button
            type="button"
            key={n}
            className={"mcChip" + (brush === n ? " on" : "")}
            aria-pressed={brush === n}
            onClick={() => setBrush(n)}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          className={"mcChip" + (erasing ? " on" : "")}
          aria-pressed={erasing}
          onClick={() => setErasing(!erasing)}
        >
          <Eraser aria-hidden="true" /> Eraser
        </button>
        <button
          type="button"
          className="mcChip"
          disabled={!history.length}
          onClick={undoArt}
        >
          <Undo2 aria-hidden="true" /> Undo
        </button>
        <button
          type="button"
          className="mcChip"
          disabled={!art}
          onClick={clearArt}
        >
          Clear
        </button>
      </div>
    </div>
  );

  return (
    <div
      className="shell"
      onKeyDown={(e) => {
        if (e.key === "Escape") toggle(false);
      }}
    >
      {openMenu && (
        <button
          className="shade"
          aria-label="Close menu"
          onClick={() => toggle(false)}
        />
      )}
      <aside ref={drawer} id="planner-menu" className={openMenu ? "open" : ""}>
        <a className="brand" href={plannerUrl(0)}>
          Dear Her
        </a>
        <small>THE BECOMING</small>
        <button
          className="mobile close"
          onClick={() => toggle(false)}
          aria-label="Close"
        >
          <X />
        </button>
        <nav>
          {navGroups.map(([group, items]) => (
            <div className="navGroup" key={group}>
              <span className="navLabel">{group}</span>
              {items.map(([label, href, Icon, isActive, isPro]) => (
                <a
                  key={label}
                  className={isActive ? "active" : ""}
                  href={href}
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => toggle(false)}
                >
                  <Icon aria-hidden="true" />
                  {label}
                  {isPro && <small>PRO</small>}
                </a>
              ))}
            </div>
          ))}
        </nav>
        <div className="asideTools">
          <span className="navLabel">Card tools</span>
          <a
            className="barLink"
            href={sample ? plannerUrl(0) : "/"}
            onClick={() => toggle(false)}
          >
            ← Back to planner
          </a>
          <a
            className="barLink"
            href="/?print=1#print"
            onClick={() => toggle(false)}
          >
            Order print copy
          </a>
          <a
            className="barLink"
            href="/?help=1#help"
            onClick={() => toggle(false)}
          >
            Help &amp; policies
          </a>
          {paid ? (
            <button type="button" onClick={printCopy}>
              <Printer aria-hidden="true" /> Print card
            </button>
          ) : (
            <a className="barLink" href="/?plans=1" onClick={() => toggle(false)}>
              Print after Premium
            </a>
          )}
        </div>
        <div className="asideFoot">
          <a href={plannerUrl(2)} className="motto" onClick={() => toggle(false)}>
            <Flower2 />
            Purpose, grace
            <br />
            and growth.
          </a>
          <div className="asideSignOut">
            {sample ? (
              <a className="asideSignOutBtn" href="/?signup=1">
                Start my planner
              </a>
            ) : (
              <SignOut />
            )}
          </div>
        </div>
      </aside>

      <main inert={openMenu}>
        <header>
          <button
            className="mobile"
            onClick={() => toggle(true)}
            ref={menuButton}
            aria-expanded={openMenu}
            aria-controls="planner-menu"
            aria-label="Menu"
          >
            <Menu />
          </button>
          <a className="brand mobile" href={plannerUrl(0)}>
            Dear Her
          </a>
          <small>2027　 /　 MONTHLY CARDS</small>
          <div className="headerRight">
            <a className="planPill" href="/?plans=1">
              {sample
                ? "Sample copy"
                : paid
                ? "Premium"
                : pending
                  ? "Request pending"
                  : trialEnded
                    ? "Trial ended · Upgrade ↗"
                    : "Free trial · Upgrade ↗"}
            </a>
            <a
              className="profile"
              aria-label="My planner profile"
              href={plannerUrl(1)}
            >
              <span>{firstName || "My planner"}</span>{" "}
              <b>{firstName?.[0]?.toUpperCase() || "♡"}</b>
            </a>
          </div>
        </header>

        <article className="monthlyDeck">
          <div className="mcHead">
            <small>
              2027 &nbsp;/&nbsp; MONTHLY CARDS &nbsp;/&nbsp;{" "}
              {String(month).padStart(2, "0")} OF 12
            </small>
            <h1>
              {months[month - 1]} · {title}
            </h1>
          </div>

          <nav className="mcMonthBar" aria-label="Choose a month">
            <a
              className={"mcStep" + (month <= 1 ? " isDisabled" : "")}
              href={cardsUrl(Math.max(1, month - 1))}
              aria-label="Previous month"
              aria-disabled={month <= 1 || undefined}
            >
              <ChevronLeft aria-hidden="true" />
            </a>
            <div className="mcMonths">
              {months.map((name, i) => (
                <a
                  key={name}
                  href={cardsUrl(i + 1)}
                  className={
                    (noted[i + 1] ? "mcNoted " : "") +
                    ((!premium && i) || trialEnded ? "mcPro" : "")
                  }
                  aria-label={
                    name + ((!premium && i) || trialEnded ? " Premium" : "")
                  }
                  aria-current={month === i + 1 ? "page" : undefined}
                >
                  {name.slice(0, 3)}
                </a>
              ))}
            </div>
            <a
              className={"mcStep" + (month >= 12 ? " isDisabled" : "")}
              href={cardsUrl(Math.min(12, month + 1))}
              aria-label="Next month"
              aria-disabled={month >= 12 || undefined}
            >
              <ChevronRight aria-hidden="true" />
            </a>
          </nav>

          {sample && (
            <p className="mcTierNote">
              Sample copy · a full year of notes, read only.{" "}
              <a href="/?signup=1">Start my planner</a>
            </p>
          )}
          {!paid && (
            <p className="mcTierNote">
              {trialEnded
                ? "Your 7-day free trial has ended. Request Premium to open the cards."
                : "January is included in the 7-day free trial. February to December are Premium. Print and download open after Premium is marked paid."}
            </p>
          )}

          {open ? (
            <>
              <div className="mcEditionBar">
                <div
                  className="mcModeSwitch"
                  role="group"
                  aria-label="Card layout"
                >
                  <button
                    type="button"
                    aria-pressed={view === "spread"}
                    onClick={() => setView("spread")}
                  >
                    <Columns2 aria-hidden="true" /> Spread
                  </button>
                  <button
                    type="button"
                    aria-pressed={view === "front"}
                    onClick={() => setView("front")}
                  >
                    <BookOpen aria-hidden="true" /> Front
                  </button>
                  <button
                    type="button"
                    aria-pressed={view === "back"}
                    onClick={() => setView("back")}
                  >
                    <Palette aria-hidden="true" />
                    <span className="mcBackFull">Back · Colour &amp; Write</span>
                    <span className="mcBackShort">Back</span>
                  </button>
                </div>
                <div className="mcActionGroup">
                  <button
                    type="button"
                    className="mcActionBtn"
                    aria-label="Enlarge"
                    onClick={() => openZoom(view === "front" ? 0 : 1)}
                  >
                    <Maximize2 aria-hidden="true" />
                    <span className="mcActionLabel">Enlarge</span>
                  </button>
                  {paid ? (
                    <button
                      type="button"
                      className="mcActionBtn"
                      aria-label="Print"
                      onClick={printCopy}
                    >
                      <Printer aria-hidden="true" />
                      <span className="mcActionLabel">Print</span>
                    </button>
                  ) : (
                    <a
                      className="mcActionBtn"
                      href="/?plans=1"
                      aria-label="Print after Premium"
                    >
                      <Printer aria-hidden="true" />
                      <span className="mcActionLabel">Print</span>
                    </a>
                  )}
                </div>
              </div>

              <div
                className={
                  "mcSpread" + (view === "spread" ? " isSpread" : " isSingle")
                }
              >
                {showFront && (
                  <figure className="mcCardSlot">
                    <figcaption className="mcSlotHead">
                      <span>Front</span>
                      <button
                        type="button"
                        className="mcMiniAction"
                        onClick={() =>
                          view === "front" ? setView("back") : openZoom(0)
                        }
                      >
                        {view === "front" ? "Flip to back →" : "Enlarge"}
                      </button>
                    </figcaption>
                    <div className="mcStage mcFrontStage">
                      <img
                        src={images[0]}
                        alt={copy[0].join(" ")}
                        draggable={false}
                      />
                    </div>
                  </figure>
                )}

                {showBack && (
                  <figure className="mcCardSlot">
                    <figcaption className="mcSlotHead">
                      <span>Back · Interactive</span>
                      <button
                        type="button"
                        className="mcMiniAction"
                        onClick={() =>
                          view === "back" ? setView("front") : openZoom(1)
                        }
                      >
                        {view === "back" ? "← Show front" : "Enlarge"}
                      </button>
                    </figcaption>
                    {colourToolbar}
                    <InteractiveCardBack
                      src={images[1]}
                      alt={copy[1].join(" ")}
                      prompt={promptText}
                      note={note}
                      onNote={saveNote}
                      art={art}
                      onCommitArt={persistArt}
                      onStartStroke={pushHistory}
                      sample={sample}
                      color={color}
                      brush={brush}
                      erasing={erasing}
                      reader={reader}
                      inputId="reflection"
                    />
                  </figure>
                )}
              </div>

              <dialog
                ref={dialog}
                className="mcZoomDialog"
                aria-label="Enlarged monthly card"
                onClick={(e) => {
                  if (e.target === e.currentTarget) dialog.current.close();
                }}
              >
                <div className="mcZoomBar">
                  <div
                    className="mcModeSwitch"
                    role="group"
                    aria-label="Enlarged card side"
                  >
                    <button
                      type="button"
                      aria-pressed={zoomSide === 0}
                      onClick={() => setZoomSide(0)}
                    >
                      Front
                    </button>
                    <button
                      type="button"
                      aria-pressed={zoomSide === 1}
                      onClick={() => setZoomSide(1)}
                    >
                      Back · Interactive
                    </button>
                  </div>
                  <button
                    type="button"
                    className="mcActionBtn"
                    onClick={() => dialog.current.close()}
                  >
                    <X aria-hidden="true" /> Close
                  </button>
                </div>
                {zoomSide === 1 && colourToolbar}
                <div className="mcZoomStageWrap">
                  {zoomSide === 0 ? (
                    <div className="mcStage mcFrontStage">
                      <img
                        src={images[0]}
                        alt={copy[0].join(" ")}
                        draggable={false}
                      />
                    </div>
                  ) : (
                    <InteractiveCardBack
                      src={images[1]}
                      alt={copy[1].join(" ")}
                      prompt={promptText}
                      note={note}
                      onNote={saveNote}
                      art={art}
                      onCommitArt={persistArt}
                      onStartStroke={pushHistory}
                      sample={sample}
                      color={color}
                      brush={brush}
                      erasing={erasing}
                      reader={reader}
                    />
                  )}
                </div>
              </dialog>
            </>
          ) : (
            <div className="mcLockedWrap">
              <div className="mcMat mcLocked">
                <LockKeyhole />
                <h2>{title}</h2>
                <p>
                  {trialEnded
                    ? "Your 7-day free trial has ended. Premium includes all twelve cards."
                    : "Premium includes all twelve cards."}
                </p>
                <a className="mcLink" href="/?plans=1">
                  View Premium
                </a>
                {!trialEnded && (
                  <a className="mcReturnLink" href={cardsUrl(1)}>
                    Return to January
                  </a>
                )}
              </div>
            </div>
          )}
        </article>

        <footer>
          <span role="status">{status}</span>
          <a href="/?help=1#help" aria-label="Help and policies">
            <span className="footFull">Help &amp; policies</span>
            <span className="footShort">Help</span>
          </a>
          {paid ? (
            <button type="button" onClick={printCopy} aria-label="Print card">
              <Printer />
              <span className="footFull">Print card</span>
              <span className="footShort">Print</span>
            </button>
          ) : (
            <a href="/?plans=1" aria-label="Print after Premium">
              <Printer />
              <span className="footFull">Print after Premium</span>
              <span className="footShort">Print</span>
            </a>
          )}
        </footer>
      </main>

      <div className="dock" inert={openMenu}>
        {dockItems.map(([label, href, Icon, isActive]) => (
          <a
            key={label}
            className={isActive ? "current" : ""}
            href={href}
            aria-current={isActive ? "page" : undefined}
          >
            <Icon />
            {label}
          </a>
        ))}
      </div>
      {reader && (
        <Assistant
          member={{
            id: reader,
            name: profileName || member?.name || "Reader",
            plan: premium ? "premium" : "free",
          }}
          context={{
            page: 0,
            month: month - 1,
            title: months[month - 1] + " Monthly Card",
            onCards: true,
            viewMode: "founder",
            locked: !open,
            blankFields: open && !note.trim() ? [promptText] : [],
          }}
          onNavigate={(action) => {
            if (action?.href) window.location.assign(action.href);
          }}
        />
      )}
    </div>
  );
}
