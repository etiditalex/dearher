"use client";
import { useEffect, useState, useRef } from "react";
import {
  Bell,
  House,
  GalleryVerticalEnd,
  Images,
  CalendarDays,
  Leaf,
  BookOpen,
  PenLine,
  Mail,
  Notebook,
  Star,
  Heart,
  Palette,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  Check,
  Plus,
  Download,
  Printer,
  Flower2,
  Undo2,
  Eraser,
  Eye,
} from "lucide-react";

import { calendar, months, route } from "./planner.mjs";
import { founderLayout } from "./founder-layout.mjs";
import { paidCopy, trialDaysLeft, trialOpen } from "./trial.mjs";

import Backup from "./Backup.jsx";
import Reader from "./Reader.jsx";
import Wellbeing from "./Wellbeing.jsx";
import Reminders from "./Reminders.jsx";
import Assistant from "./Assistant.jsx";
import { isPhoneWrite, MobileWriteSheet } from "./MobileWrite.jsx";
import SignOut from "./SignOut.jsx";

const art = [2, 1, 3, 2];
const palette = [
  ["#af5069", "Rose"],
  ["#deb278", "Gold"],
  ["#72927c", "Sage"],
  ["#89699a", "Plum"],
  ["#47323a", "Espresso"],
];
const brushes = [
  [6, "Fine"],
  [12, "Medium"],
  [22, "Bold"],
];
const colouringPages = [24, 37, 50, 63];

function FounderInteractive({
  founder,
  book,
  p,
  m,
  month,
  position,
  title,
  data,
  set,
  day,
  choose,
  remind,
  photo,
  photoError,
  sample = false,
}) {
  const svg = founder.pages[p];
  const layout = founderLayout(svg, book[p], p, founder.viewBox);
  const canvasRef = useRef(null),
    [color, pick] = useState(palette[0][0]),
    [size, setSize] = useState(12),
    [erasing, setErasing] = useState(false),
    [history, setHistory] = useState([]);
  const [phoneWrite, setPhoneWrite] = useState(null);
  const openPhoneWrite = (event, key, label) => {
    if (sample || !isPhoneWrite()) return;
    event.preventDefault();
    event.currentTarget?.blur?.();
    setPhoneWrite({ key, label });
  };
  useEffect(() => {
    setPhoneWrite(null);
  }, [p]);
  const artData = layout.kind === "colouring" ? data["art" + p] : null;

  useEffect(() => {
    setHistory([]);
  }, [p]);

  useEffect(() => {
    if (layout.kind !== "colouring" || !canvasRef.current) return;
    const c = canvasRef.current,
      ctx = c.getContext("2d");
    ctx.clearRect(0, 0, c.width, c.height);
    if (artData) {
      const im = new Image();
      im.onload = () => ctx.drawImage(im, 0, 0);
      im.src = artData;
    }
  }, [layout.kind, artData, p]);

  function draw(e, startStroke) {
    const c = e.currentTarget,
      r = c.getBoundingClientRect(),
      ctx = c.getContext("2d"),
      x = ((e.clientX - r.left) * c.width) / r.width,
      y = ((e.clientY - r.top) * c.height) / r.height;
    ctx.globalCompositeOperation = erasing ? "destination-out" : "source-over";
    ctx.lineWidth = erasing ? size * 1.8 : size;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = color;
    if (startStroke) {
      setHistory((old) => [...old.slice(-14), artData || ""]);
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

  function undo() {
    if (!history.length) return;
    const previous = history.at(-1);
    setHistory((old) => old.slice(0, -1));
    set("art" + p, previous);
  }

  const actionsDone =
    layout.kind === "actions"
      ? layout.boxes.filter(
          (b) => data[p + "-" + b.i]?.trim() && data[p + "-" + b.i + "done"],
        ).length
      : 0;

  return (
    <div className="founderView">
      <h1 className="editionTitle">
        {p ? title : "Dear Her · Becoming Her Best Self"}
      </h1>
      {layout.kind === "colouring" ? (
        <div className="row sketchTools founderTools">
          <div className="sketchGroup" role="group" aria-label="Colours">
            {palette.map(([c, label]) => (
              <button
                type="button"
                aria-pressed={!erasing && color === c}
                aria-label={"Paint " + label}
                title={label}
                key={c}
                style={{
                  background: c,
                  width: 34,
                  height: 34,
                  borderRadius: 40,
                  color: "white",
                }}
                onClick={() => {
                  setErasing(false);
                  pick(c);
                }}
              >
                {!erasing && color === c ? "✓" : ""}
              </button>
            ))}
          </div>
          <div className="sketchGroup" role="group" aria-label="Brush size">
            {brushes.map(([n, label]) => (
              <button
                type="button"
                key={n}
                className={"toolChip" + (size === n ? " on" : "")}
                aria-pressed={size === n}
                onClick={() => setSize(n)}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              className={"toolChip" + (erasing ? " on" : "")}
              aria-pressed={erasing}
              onClick={() => setErasing(!erasing)}
            >
              <Eraser size={15} aria-hidden="true" /> Eraser
            </button>
            <button
              type="button"
              className="toolChip"
              disabled={!history.length}
              onClick={undo}
            >
              <Undo2 size={15} aria-hidden="true" /> Undo
            </button>
            <button
              type="button"
              className="toolChip"
              onClick={() => {
                if (confirm("Clear this drawing?")) {
                  setHistory((old) => [...old.slice(-14), artData || ""]);
                  set("art" + p, "");
                }
              }}
            >
              Clear
            </button>
          </div>
        </div>
      ) : (
        <p className="founderHint">
          {layout.kind === "static"
            ? p === 0
              ? "Original 2027 Founder Edition · Flip to the next page or choose any section to write directly on the pages."
              : "Original 2027 Founder Edition"
            : layout.kind === "calendar"
              ? "Tap any date on the calendar, then write on the lines below."
              : layout.kind === "actions"
                ? `Write directly in each week’s box and tick when done · ${actionsDone} of ${layout.boxes.length} completed`
                : "Tap any line to write directly on the original page."}
        </p>
      )}
      <div className="founderStage">
        <svg
          className="founderPage"
          viewBox={founder.viewBox}
          aria-label={"Founder Edition page " + (position + 1)}
          dangerouslySetInnerHTML={{ __html: svg }}
        />
        {layout.kind === "prompts" &&
          layout.fields.map((f) => {
            const k = p + "-" + f.i;
            return (
              <textarea
                key={k}
                className="founderInput"
                aria-label={f.label}
                placeholder="Write here…"
                value={data[k] || ""}
                readOnly={sample}
                onChange={(e) => set(k, e.target.value)}
                onPointerDown={(e) => openPhoneWrite(e, k, f.label)}
                onFocus={(e) => openPhoneWrite(e, k, f.label)}
                style={{
                  left: f.left + "%",
                  top: f.top + "%",
                  width: f.width + "%",
                  height: f.height + "%",
                  "--step": f.stepCqw + "cqw",
                }}
              />
            );
          })}
        {layout.kind === "actions" &&
          layout.boxes.map((box) => {
            const k = p + "-" + box.i;
            const checked = !!data[k]?.trim() && !!data[k + "done"];
            return (
              <div key={k} className="founderActionWrap">
                <label
                  className="founderCheck"
                  style={{
                    left: box.check.left + "%",
                    top: box.check.top + "%",
                    width: box.check.width + "%",
                    height: box.check.height + "%",
                  }}
                >
                  <input
                    type="checkbox"
                    aria-label={"Complete week " + (box.i + 1)}
                    disabled={sample || !data[k]?.trim()}
                    checked={checked}
                    onChange={(e) => set(k + "done", e.target.checked)}
                  />
                  <span>
                    <Check size={13} />
                  </span>
                </label>
                <textarea
                  className={
                    "founderInput founderActionInput" +
                    (checked ? " isDone" : "")
                  }
                  aria-label={box.label}
                  placeholder="Add this week’s main action…"
                  value={data[k] || ""}
                  readOnly={sample}
                  onChange={(e) => set(k, e.target.value)}
                  onPointerDown={(e) => openPhoneWrite(e, k, box.label)}
                  onFocus={(e) => openPhoneWrite(e, k, box.label)}
                  style={{
                    left: box.input.left + "%",
                    top: box.input.top + "%",
                    width: box.input.width + "%",
                    height: box.input.height + "%",
                    "--step": box.input.stepCqw + "cqw",
                  }}
                />
              </div>
            );
          })}
        {layout.kind === "calendar" && (
          <>
            {layout.cells.map((cell) => {
              const note = data[p + "date" + cell.day]?.trim() || "";
              const active = day === cell.day;
              return (
                <button
                  type="button"
                  key={cell.day}
                  className={
                    "founderDay" +
                    (active ? " isSelected" : "") +
                    (note ? " hasNote" : "")
                  }
                  aria-label={cell.day + " " + month + " 2027"}
                  aria-pressed={active}
                  onClick={() => choose(cell.day)}
                  style={{
                    left: cell.left + "%",
                    top: cell.top + "%",
                    width: cell.width + "%",
                    height: cell.height + "%",
                  }}
                >
                  {note && <span className="founderDayPreview">{note}</span>}
                </button>
              );
            })}
            {layout.notes && (
              <>
                <div
                  className="founderCalMeta"
                  style={{
                    left: layout.notes.headerLeftPct + "%",
                    top: layout.notes.headerTopPct + "%",
                    width: layout.notes.headerWidthPct + "%",
                  }}
                >
                  <span>
                    {day} {month}
                  </span>
                  {!sample && (
                  <button
                    type="button"
                    onClick={() =>
                      remind({
                        day:
                          "2027-" +
                          String(m + 1).padStart(2, "0") +
                          "-" +
                          String(day).padStart(2, "0"),
                      })
                    }
                  >
                    <Bell aria-hidden="true" /> Remind
                  </button>
                  )}
                </div>
                <textarea
                  className="founderInput"
                  aria-label={`Dates to remember for ${day} ${month}`}
                  placeholder={`Write notes for ${day} ${month}…`}
                  value={data[p + "date" + day] || ""}
                  readOnly={sample}
                  onChange={(e) => set(p + "date" + day, e.target.value)}
                  onPointerDown={(e) =>
                    openPhoneWrite(
                      e,
                      p + "date" + day,
                      `Dates to remember for ${day} ${month}`,
                    )
                  }
                  onFocus={(e) =>
                    openPhoneWrite(
                      e,
                      p + "date" + day,
                      `Dates to remember for ${day} ${month}`,
                    )
                  }
                  style={{
                    left: layout.notes.left + "%",
                    top: layout.notes.top + "%",
                    width: layout.notes.width + "%",
                    height: layout.notes.height + "%",
                    "--step": layout.notes.stepCqw + "cqw",
                  }}
                />
              </>
            )}
          </>
        )}
        {layout.kind === "colouring" && (
          <canvas
            ref={canvasRef}
            width="600"
            height="900"
            className="founderCanvas"
            aria-label={"Colouring canvas for " + title}
            onPointerDown={(e) => !sample && draw(e, true)}
            onPointerMove={(e) => draw(e, false)}
            onLostPointerCapture={(e) =>
              set("art" + p, e.currentTarget.toDataURL())
            }
            style={{
              left: layout.canvas.left + "%",
              top: layout.canvas.top + "%",
              width: layout.canvas.width + "%",
              height: layout.canvas.height + "%",
            }}
          />
        )}
      </div>
      {p === 4 && (
        <section className="paper founderVisionPhotos">
          <div className="row">
            <h3>Vision board photos</h3>
            <span>Synced with your vision board</span>
          </div>
          {photoError && (
            <p role="alert" className="inlineAlert">
              {photoError}
            </p>
          )}
          <div className="founderPhotoRow">
            {book[4].slice(2).map((label, i) => {
              const k = "photo" + i;
              return (
                <div key={label} className="founderPhotoCard">
                  <img alt="" src={data[k] || "/image" + art[i] + ".png"} />
                  <strong>{label}</strong>
                  <div className="founderPhotoActions">
                    {!sample && (
                    <label className="upload">
                      <Plus size={15} />
                      {data[k] ? "Change" : "Add"}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => photo(e, k)}
                      />
                    </label>
                    )}
                    {data[k] && !sample && (
                      <button
                        type="button"
                        className="toolChip"
                        onClick={() => set(k, "")}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
      {phoneWrite && (
        <MobileWriteSheet
          label={phoneWrite.label}
          value={data[phoneWrite.key] || ""}
          onChange={(value) => set(phoneWrite.key, value)}
          onClose={() => setPhoneWrite(null)}
        />
      )}
    </div>
  );
}

export default function Planner({
  book,
  member,
  initialCloud,
  showPlans,
  sendReminder,
  saveProfile,
  changePassword,
  googleLink,
  founder,
  sample = false,
}) {
  const [textMode, mode] = useState(false),
    [focus, setFocus] = useState(false);
  const [open, toggle] = useState(false);
  const menuButton = useRef(null);
  const reminderDialog = useRef(null);
  const [reminderDate, remind] = useState(null);
  const drawer = useRef(null);
  const key = "dearher.2027." + member.id;
  const [plans, viewPlan] = useState(showPlans);
  const premium = paidCopy(member.plan),
    pending = member.plan === "pending",
    trialEnded = !premium && !trialOpen(member.joined),
    daysLeft = trialDaysLeft(member.joined);
  const defaultName = member.name === "Reader" ? "" : member.name || "";

  const [[p, m], setRoute] = useState([0, 0]),
    [data, setData] = useState(() =>
      initialCloud?.data
        ? { "1-0": defaultName, ...initialCloud.data }
        : { "1-0": defaultName },
    ),
    [day, choose] = useState(1),
    [ready, init] = useState(false),
    [status, report] = useState("Opening planner…"),
    [photoError, setPhotoError] = useState(""),
    [profileName, setProfileName] = useState(
      initialCloud?.data?.["1-0"] || defaultName,
    ),
    [profileMsg, setProfileMsg] = useState(""),
    [profileBusy, setProfileBusy] = useState(false),
    [pwMsg, setPwMsg] = useState(""),
    [pwBusy, setPwBusy] = useState(false);

  const cardPrefix = "dearher:cards:2027:" + member.id + ":";
  const cardArtPrefix = cardPrefix + "art:";

  useEffect(() => {
    document.body.classList.toggle("dhUnpaidCopy", !premium);
    return () => document.body.classList.remove("dhUnpaidCopy");
  }, [premium]);

  useEffect(() => {
    if (!open) return;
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
  }, [open]);

  useEffect(() => {
    if (sample) return;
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
    const restore = (e) => {
      if (e.persisted) location.reload();
    };
    window.addEventListener("pageshow", restore);
    return () => {
      clearInterval(timer);
      channel?.close();
      window.removeEventListener("pageshow", restore);
    };
  }, [member.expires, sample]);

  useEffect(() => {
    function pull(e) {
      if (!e.key?.startsWith(cardPrefix)) return;
      if (e.key.startsWith(cardArtPrefix)) {
        const n = Number(e.key.slice(cardArtPrefix.length));
        if (n >= 1 && n <= 12)
          setData((d) => ({ ...d, ["cardArt" + n]: e.newValue || "" }));
        return;
      }
      const n = Number(e.key.slice(cardPrefix.length));
      if (n >= 1 && n <= 12)
        setData((d) => ({ ...d, ["card" + n]: e.newValue || "" }));
    }
    window.addEventListener("storage", pull);
    return () => window.removeEventListener("storage", pull);
  }, [cardPrefix, cardArtPrefix]);

  useEffect(() => {
    function load() {
      setRoute(route(location.hash));
      if (location.hash) viewPlan(false);
      toggle(false);
      choose(1);
      setPhotoError("");
      window.scrollTo(0, 0);
    }
    load();
    window.addEventListener("hashchange", load);
    let cancelled = false;
    (async () => {
      if (sample) {
        const saved = initialCloud?.data || {};
        if (!cancelled) {
          setData(saved);
          if (saved["1-0"]) setProfileName(saved["1-0"]);
          init(true);
          report("Sample copy · read only");
        }
        return;
      }
      try {
        const cards = {};
        for (let i = 1; i <= 12; i++) {
          const note = localStorage.getItem(cardPrefix + i);
          if (note !== null) cards["card" + i] = note;
          const art = localStorage.getItem(cardArtPrefix + i);
          if (art !== null) cards["cardArt" + i] = art;
        }
        const rawLocal = localStorage.getItem(key);
        const localObj = rawLocal ? JSON.parse(rawLocal) : null;
        const syncAllowed = localStorage.getItem(key + ".sync") !== "no";
        const cloudData =
          syncAllowed && initialCloud?.data ? initialCloud.data : null;
        let saved;
        if (!localObj && cloudData) {
          saved = { ...cloudData, ...cards };
          const cloudText = JSON.stringify(cloudData);
          localStorage.setItem(key, JSON.stringify(saved));
          for (let i = 1; i <= 12; i++) {
            if (typeof saved["card" + i] === "string")
              localStorage.setItem(cardPrefix + i, saved["card" + i]);
            if (typeof saved["cardArt" + i] === "string")
              localStorage.setItem(cardArtPrefix + i, saved["cardArt" + i]);
          }
          if (initialCloud?.rev && crypto?.subtle) {
            const buf = await crypto.subtle.digest(
              "SHA-256",
              new TextEncoder().encode(cloudText),
            );
            const hash = Array.from(new Uint8Array(buf)).join(".");
            localStorage.setItem(
              key + ".base",
              JSON.stringify({ rev: initialCloud.rev, hash }),
            );
          }
        } else {
          saved = {
            "1-0": defaultName,
            ...(localObj || {}),
            ...cards,
          };
        }
        if (cancelled) return;
        setData(saved);
        if (saved["1-0"]) setProfileName(saved["1-0"]);
        init(true);
      } catch {
        if (!cancelled) report("Storage unavailable · export before leaving");
      }
    })();
    return () => {
      cancelled = true;
      window.removeEventListener("hashchange", load);
    };
  }, []);

  useEffect(() => {
    if (!ready || sample) return;
    try {
      localStorage.setItem(key, JSON.stringify(data));
      for (let i = 1; i <= 12; i++) {
        const value = data["card" + i];
        if (value !== undefined && localStorage.getItem(cardPrefix + i) !== value)
          localStorage.setItem(cardPrefix + i, value);
        const art = data["cardArt" + i];
        if (art !== undefined && localStorage.getItem(cardArtPrefix + i) !== art)
          localStorage.setItem(cardArtPrefix + i, art);
      }
      let cloud = true;
      try {
        cloud = localStorage.getItem(key + ".sync") !== "no";
      } catch {}
      report(cloud ? "Saving to cloud…" : "Saved on this browser");
    } catch {
      report("Storage full · export before leaving");
    }
  }, [data, ready, sample]);

  const set = (k, v) => {
    if (sample) return;
    setData((old) => ({ ...old, [k]: v }));
  };
  const start = months[m],
    month = book[start][0].split(" ")[0],
    [title, subtitle, ...fields] = book[p],
    name = (data["1-0"] || profileName)?.trim().split(/\s+/)[0];
  const order = founder?.order ?? book.map((_, i) => i);
  const position = order.indexOf(p);
  const last = position === order.length - 1;
  const locked = book[p].length === 1;
  const cardHref =
    (sample ? "/sample/cards?month=" : "/cards?month=") +
    (premium ? m + 1 : 1);
  const url = (n, j = m) => "#" + n + "/" + j;

  const navGroups = [
    [
      "Start",
      [
        ["Home", 0, House, p === 0],
        sample
          ? ["My planner", "/", Eye, false]
          : ["Filled 2027 sample", "/sample", Eye, false],
        ["My vision", 4, Images, p === 4],
        ["Year at a glance", 5, CalendarDays, p === 5],
        ["Life areas", 6, Leaf, p >= 6 && p <= 11],
      ],
    ],
    [
      "Monthly rhythm",
      [
        [
          "Monthly planner",
          start,
          BookOpen,
          p >= start && p <= start + 2,
        ],
        ["Reflections", start + 3, PenLine, p === start + 3],
        ["Monthly Cards", null, GalleryVerticalEnd, false],
        [
          "Colouring pages",
          24,
          Palette,
          colouringPages.includes(p),
        ],
      ],
    ],
    [
      "Journal & closing",
      [
        ["Letters", 3, Mail, p === 3 || p === 65],
        ["Notes & dreams", 66, Notebook, p === 66],
        ["Year in review", 64, Star, p === 64 || p === 67],
        ["Founder’s letter", 68, Heart, p === 68],
      ],
    ],
  ];

  const dockItems = [
    ["Home", 0, House, p === 0, url(0)],
    ["Vision", 4, Images, p === 4, url(4)],
    ["Planner", start, BookOpen, p >= start && p <= start + 2, url(start)],
    ["Cards", null, GalleryVerticalEnd, false, cardHref],
    ["Journal", start + 3, PenLine, p === start + 3, url(start + 3)],
  ];

  function photo(e, k) {
    const input = e.target;
    let file = input.files?.[0];
    input.value = "";
    if (!file) return;
    setPhotoError("");
    let im = new Image();
    im.onload = () => {
      URL.revokeObjectURL(im.src);
      let c = document.createElement("canvas"),
        s = Math.min(1, 850 / Math.max(im.width, im.height));
      c.width = im.width * s;
      c.height = im.height * s;
      c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      set(k, c.toDataURL("image/jpeg", 0.8));
    };
    im.onerror = () => {
      URL.revokeObjectURL(im.src);
      setPhotoError("Choose a JPG, PNG or WebP image.");
    };
    im.src = URL.createObjectURL(file);
  }

  function download() {
    if (!premium) {
      viewPlan(true);
      return;
    }
    let a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    );
    a.download = "Dear-Her-2027.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }
  function printCopy() {
    if (!premium) {
      viewPlan(true);
      return;
    }
    window.print();
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    if (!saveProfile || profileBusy) return;
    setProfileBusy(true);
    setProfileMsg("");
    try {
      const res = await saveProfile(profileName);
      if (res.error) setProfileMsg(res.error);
      else {
        setProfileName(res.name);
        set("1-0", res.name);
        setProfileMsg("Display name saved.");
      }
    } catch {
      setProfileMsg("Could not save right now. Please retry.");
    } finally {
      setProfileBusy(false);
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    if (!changePassword || pwBusy) return;
    const form = e.currentTarget;
    const fieldsData = Object.fromEntries(new FormData(form));
    setPwBusy(true);
    setPwMsg("");
    try {
      const res = await changePassword(fieldsData);
      if (res.error) setPwMsg(res.error);
      else {
        form.reset();
        setPwMsg("Password updated. Other devices were signed out.");
      }
    } catch {
      setPwMsg("Could not update password right now. Please retry.");
    } finally {
      setPwBusy(false);
    }
  }

  function returnToPlanner() {
    viewPlan(false);
    if (locked) {
      location.hash = "#0/0";
    }
  }

  const picker = (
    <div className="picker">
      {[-1, 1].map((i) => (
        <a
          key={i}
          aria-label={i < 0 ? "Previous month" : "Next month"}
          href={url(
            p ? p - start + months[(m + i + 12) % 12] : 0,
            (m + i + 12) % 12,
          )}
        >
          {i < 0 ? <ChevronLeft /> : <ChevronRight />}
        </a>
      ))}
    </div>
  );

  return (
    <div
      className={
        focus && textMode && !locked && !plans
          ? "shell readingFocus"
          : "shell"
      }
      onKeyDown={(e) => {
        if (e.key === "Escape") toggle(false);
      }}
    >
      {open && (
        <button
          className="shade"
          aria-label="Close menu"
          onClick={() => toggle(false)}
        />
      )}
      <aside ref={drawer} id="planner-menu" className={open ? "open" : ""}>
        <a className="brand" href={url(0)} onClick={() => viewPlan(false)}>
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
              {items.map(([label, n, Icon, isActive]) =>
                typeof n === "string" ? (
                  <a
                    key={label}
                    href={n}
                    onClick={() => toggle(false)}
                  >
                    <Icon aria-hidden="true" />
                    {label}
                  </a>
                ) : n === null ? (
                  <a
                    key="monthly-cards"
                    href={cardHref}
                    onClick={() => toggle(false)}
                  >
                    <Icon aria-hidden="true" /> {label}
                  </a>
                ) : (
                  <a
                    key={label}
                    className={!plans && isActive ? "active" : ""}
                    href={url(n)}
                    onClick={() => {
                      viewPlan(false);
                      toggle(false);
                    }}
                  >
                    <Icon aria-hidden="true" />
                    {label}
                    {book[n].length === 1 && <small>PRO</small>}
                  </a>
                ),
              )}
            </div>
          ))}
        </nav>
        <div className="asideTools">
          <span className="navLabel">Planner tools</span>
          {sample ? (
            <a className="barLink" href="/?signup=1" onClick={() => toggle(false)}>
              Start my own planner
            </a>
          ) : (
          <Backup
            member={member}
            data={data}
            ready={ready}
            book={book}
            replace={setData}
            download={download}
            canDownload={premium}
            onStatus={report}
          />
          )}
          {!sample && (
          <button
            type="button"
            className="reminderTrigger"
            onClick={() => {
              toggle(false);
              remind({});
            }}
          >
            <Bell aria-hidden="true" /> Reminders
          </button>
          )}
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
          {premium ? (
            <>
              {!sample && (
              <button type="button" onClick={download}>
                <Download aria-hidden="true" /> Export data
              </button>
              )}
              <button type="button" onClick={printCopy}>
                <Printer aria-hidden="true" /> Print page
              </button>
            </>
          ) : (
            <button type="button" onClick={() => viewPlan(true)}>
              <Printer aria-hidden="true" /> Print after Premium
            </button>
          )}
        </div>
        <div className="asideFoot">
          <a
            href={url(2)}
            className={"motto" + (!plans && p === 2 ? " active" : "")}
            onClick={() => {
              viewPlan(false);
              toggle(false);
            }}
          >
            <Flower2 />
            Purpose, grace
            <br />
            and growth.
          </a>
          <div className="asideSignOut">
            {sample ? (
              <a className="barLink" href="/?signup=1">
                Start my planner
              </a>
            ) : (
            <SignOut />
            )}
          </div>
        </div>
      </aside>
      <dialog
        ref={reminderDialog}
        className="reminderDialog"
        aria-labelledby="reminder-title"
        onClose={() => remind(null)}
        onClick={(e) => {
          if (e.target === e.currentTarget) reminderDialog.current.close();
        }}
      >
        <Reminders
          member={member}
          send={sendReminder}
          selectedDate={reminderDate}
          dialog={reminderDialog}
        />
      </dialog>
      <main inert={open}>
        <header>
          <button
            className="mobile"
            onClick={() => toggle(true)}
            ref={menuButton}
            aria-expanded={open}
            aria-controls="planner-menu"
            aria-label="Menu"
          >
            <Menu />
          </button>
          <a
            className="brand mobile"
            href={url(0)}
            onClick={() => viewPlan(false)}
          >
            Dear Her
          </a>
          <small>2027　 /　 INTENTIONAL LIVING</small>
          <div className="headerRight">
            {sample ? (
              <a className="planPill" href="/?signup=1">
                Sample copy
              </a>
            ) : (
            <button
              className={"planPill" + (plans ? " active" : "")}
              onClick={() => viewPlan(!plans)}
            >
              {premium
                  ? "Premium"
                  : pending
                    ? "Request pending"
                    : trialEnded
                      ? "Trial ended · Upgrade ↗"
                      : "Free trial · Upgrade ↗"}
            </button>
            )}
            <a
              className="profile"
              aria-label="My planner profile"
              href={url(1)}
              onClick={() => viewPlan(false)}
            >
              <span>{name || "My planner"}</span>{" "}
              <b>{name?.[0]?.toUpperCase() || "♡"}</b>
            </a>
          </div>
        </header>
        {p === 0 && !plans && !textMode && (
          <div className="founderHomeBar">
            <div>
              <h1>{name ? "Welcome, " + name : "Dear beautiful woman"}</h1>
              <p>{book[2][1]}</p>
              {sample && (
                <p className="sampleNote">
                  This is a filled sample of 2027. Every month, card and
                  reflection is written. Your own planner stays private.{" "}
                  <a href="/?signup=1">Start my planner</a>
                </p>
              )}
              {!premium && (
                <p>
                  {trialEnded
                    ? "Your 7-day free trial has ended. Request Premium to keep planning."
                    : "Free trial · " +
                      daysLeft +
                      (daysLeft === 1 ? " day" : " days") +
                      " left. Print and download open after Premium is marked paid."}
                </p>
              )}
            </div>
          </div>
        )}
        {founder && !plans && (
          <div className="editionBar">
            <label>
              Page{" "}
              <select
                aria-label="Go to page"
                value={p}
                onChange={(e) => {
                  location.hash = url(Number(e.target.value));
                }}
              >
                {order.map((id, i) => (
                  <option key={id} value={id}>
                    {i + 1}. {id === 0 ? "Cover" : book[id][0]}
                    {book[id].length === 1 ? " · Premium" : ""}
                  </option>
                ))}
              </select>
            </label>
            <div className="modeSwitch" role="group" aria-label="View mode">
              <button
                aria-pressed={!textMode}
                onClick={() => {
                  mode(false);
                  setFocus(false);
                }}
              >
                <BookOpen aria-hidden="true" /> Founder Edition
              </button>
              <button
                aria-pressed={textMode}
                onClick={() => {
                  mode(true);
                  setFocus(false);
                  if (!textMode && !p && book[data.lastRead]?.length > 1)
                    location.hash = url(+data.lastRead);
                }}
              >
                {!textMode && !p && Number(data.lastRead) > 0
                  ? "Resume reading"
                  : "Reading mode"}
              </button>
            </div>
            <a className="plannerCards" href={cardHref}>
              <GalleryVerticalEnd aria-hidden="true" /> Monthly Cards
            </a>
          </div>
        )}
        {plans || locked ? (
          <section className="plans">
            <button
              type="button"
              className="backToPlanner"
              onClick={returnToPlanner}
            >
              <ChevronLeft aria-hidden="true" />{" "}
              {locked && !trialEnded ? "Back to January" : "Back to planner"}
            </button>
            <small>DEAR HER / ACCOUNT &amp; MEMBERSHIP</small>
            <h1>
              {premium
                ? "Your full year is open"
                : pending
                  ? "Request received"
                  : trialEnded
                    ? "Your 7-day free trial has ended"
                    : locked
                      ? (p ? title : month) + " is in Premium"
                      : "Account & membership"}
            </h1>
            <p>
              {pending
                ? "Your request is with the Dear Her team. We will email payment instructions to your account address. After we verify your KSh 2,499 payment, choose Check access."
                : member.email}
            </p>
            {pending && <section className="paper">
              <p>Already paid? Please do not pay twice. <a href="/?help=1#help">Contact Dear Her</a></p>
            </section>}
            <div className="split">
              <section className="paper">
                <h3>Free trial · 7 days</h3>
                <p>
                  Vision board, annual priorities, faith and gratitude, a letter
                  to yourself, January’s calendar, actions, reflections and
                  January’s monthly card. Print and download stay closed until
                  Premium is marked paid.
                </p>
                <a
                  className="btn"
                  href={locked ? "/#0/0" : url(p)}
                  onClick={(e) => {
                    if (!locked) {
                      e.preventDefault();
                      viewPlan(false);
                    } else {
                      viewPlan(false);
                    }
                  }}
                >
                  Open planner
                </a>
              </section>
              <section className="paper">
                <h3>Premium · 2027 · KSh 2,499</h3>
                <p>
                  All twelve months, all twelve monthly cards, money, career,
                  wellness, relationships, travel, four colouring pages, notes
                  and year-end review. Print and download the copy after we mark
                  Premium paid.
                </p>
                {!premium && !pending ? (
                  <form action="/account" method="post">
                    <input type="hidden" name="mode" value="upgrade" />
                    <button className="btn">Request Premium →</button>
                    <p>
                      Premium is KSh 2,499. The Dear Her team will email payment instructions and activate Premium after verifying your payment. No charge is made when you request access.
                    </p>
                  </form>
                ) : premium ? (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => viewPlan(false)}
                  >
                    Return to planner
                  </button>
                ) : (
                  <a className="btn" href="/">
                    Check access
                  </a>
                )}
              </section>
            </div>
            {plans && !sample && (
              <div className="accountSettings">
                <section className="paper">
                  <h3>Profile details</h3>
                  <p>
                    Signed in as <strong>{member.email}</strong>
                  </p>
                  {saveProfile && (
                    <form
                      className="accountForm"
                      onSubmit={handleSaveProfile}
                    >
                      <label>
                        Display name
                        <input
                          type="text"
                          value={profileName}
                          maxLength={60}
                          placeholder="How should we greet you?"
                          onChange={(e) => {
                            setProfileName(e.target.value);
                            setProfileMsg("");
                          }}
                        />
                      </label>
                      <button
                        type="submit"
                        className="btn"
                        disabled={profileBusy || !profileName.trim()}
                      >
                        {profileBusy ? "Saving…" : "Save name"}
                      </button>
                      {profileMsg && <p role="status">{profileMsg}</p>}
                    </form>
                  )}
                  <div className="accountLinks">
                    <a href="/?print=1#print">Order physical planner →</a>
                    <a href="/?help=1#help">Help, privacy &amp; support →</a>
                  </div>
                </section>
                <section className="paper">
                  <h3>Sign-in &amp; security</h3>
                  {member.googleLinked ? (
                    <p role="status">
                      Google sign-in connected ✓ ({member.email})
                    </p>
                  ) : (
                    googleLink
                  )}
                  {changePassword && (
                    <details className="passwordBox">
                      <summary>Change password</summary>
                      <form
                        className="accountForm"
                        onSubmit={handleChangePassword}
                      >
                        <label>
                          Current password
                          <input
                            type="password"
                            name="current"
                            required
                            autoComplete="current-password"
                            maxLength={128}
                          />
                        </label>
                        <label>
                          New password (10+ characters)
                          <input
                            type="password"
                            name="next"
                            required
                            autoComplete="new-password"
                            minLength={10}
                            maxLength={128}
                          />
                        </label>
                        <label>
                          Repeat new password
                          <input
                            type="password"
                            name="confirm"
                            required
                            autoComplete="new-password"
                            minLength={10}
                            maxLength={128}
                          />
                        </label>
                        <button
                          type="submit"
                          className="btn"
                          disabled={pwBusy}
                        >
                          {pwBusy ? "Updating…" : "Update password"}
                        </button>
                        {pwMsg && <p role="status">{pwMsg}</p>}
                      </form>
                    </details>
                  )}
                  <div className="accountSignOut">
                    <p>Signing out normally keeps entries and photos in this browser. On a shared device, close other planner tabs and clear your synced copy below.</p>
                    <SignOut reader={member.id} />
                  </div>
                </section>
              </div>
            )}
          </section>
        ) : (
          <article key={p + "-" + m}>
            {textMode ? (
              <Reader
                book={book}
                p={p}
                order={order}
                data={data}
                set={set}
                mode={mode}
                url={url}
                member={member}
                focus={focus}
                setFocus={setFocus}
              />
            ) : (
              <>
                {p >= start && p <= start + 3 && (
                  <div className="row founderMonthBar">
                    <div className="tabs">
                      {[
                        "Calendar",
                        "Intentions",
                        "Action plan",
                        "Reflection",
                      ].map((s, i) => (
                        <a
                          key={s}
                          className={p === start + i ? "on" : ""}
                          href={url(start + i)}
                        >
                          {s}
                        </a>
                      ))}
                    </div>
                    {picker}
                  </div>
                )}
                {(p === 1 || p === 2) && (
                  <div className="tabs founderMonthBar">
                    <a className={p === 1 ? "on" : ""} href={url(1)}>
                      This belongs to her
                    </a>
                    <a className={p === 2 ? "on" : ""} href={url(2)}>
                      Dear beautiful woman
                    </a>
                  </div>
                )}
                {p >= 6 && p <= 11 && (
                  <div className="tabs founderMonthBar">
                    {book.slice(6, 12).map(([s], i) => (
                      <a
                        className={
                          (p === i + 6 ? "on " : "") +
                          (book[i + 6].length === 1 ? "lockedTab" : "")
                        }
                        key={s}
                        href={url(i + 6)}
                      >
                        {s}
                        {book[i + 6].length === 1 && <small>PRO</small>}
                      </a>
                    ))}
                  </div>
                )}
                {colouringPages.includes(p) && (
                  <div className="tabs founderMonthBar">
                    {colouringPages.map((id) => (
                      <a
                        key={id}
                        className={
                          (p === id ? "on " : "") +
                          (book[id].length === 1 ? "lockedTab" : "")
                        }
                        href={url(id)}
                      >
                        {book[id][0]}
                        {book[id].length === 1 && <small>PRO</small>}
                      </a>
                    ))}
                  </div>
                )}
                {(p === 3 || p === 65) && (
                  <div className="tabs founderMonthBar">
                    <a className={p === 3 ? "on" : ""} href={url(3)}>
                      Future me
                    </a>
                    <a
                      className={
                        (p === 65 ? "on " : "") +
                        (book[65].length === 1 ? "lockedTab" : "")
                      }
                      href={url(65)}
                    >
                      Letter to 2028
                      {book[65].length === 1 && <small>PRO</small>}
                    </a>
                  </div>
                )}
                {(p === 64 || p === 67) && (
                  <div className="tabs founderMonthBar">
                    <a className={p === 64 ? "on" : ""} href={url(64)}>
                      Year in review
                    </a>
                    <a
                      className={
                        (p === 67 ? "on " : "") +
                        (book[67].length === 1 ? "lockedTab" : "")
                      }
                      href={url(67)}
                    >
                      With grace
                      {book[67].length === 1 && <small>PRO</small>}
                    </a>
                  </div>
                )}
                <FounderInteractive
                  founder={founder}
                  book={book}
                  p={p}
                  m={m}
                  month={month}
                  position={position}
                  title={title}
                  data={data}
                  set={set}
                  day={day}
                  choose={choose}
                  remind={remind}
                  photo={photo}
                  photoError={photoError}
                  sample={sample}
                />
                {p === 0 && (
                  <div className="founderHomeWellbeing">
                    <Wellbeing
                      data={data}
                      set={set}
                      m={m}
                      month={month}
                      calendar={calendar}
                      book={book}
                      start={start}
                      sample={sample}
                    />
                  </div>
                )}
              </>
            )}
            <div className="row bottom editionNav">
              {position > 0 ? (
                <a href={url(order[position - 1])}>← Previous</a>
              ) : (
                <span />
              )}
              <small>
                {position + 1} / {order.length}
              </small>
              <a className="btn" href={url(last ? 0 : order[position + 1])}>
                {last ? "Cover" : "Continue"} <ArrowRight />
              </a>
            </div>
          </article>
        )}
        <footer>
          <span role="status">{status}</span>
          <a href="/?help=1#help" aria-label="Help and policies">
            <span className="footFull">Help &amp; policies</span>
            <span className="footShort">Help</span>
          </a>
          {premium ? (
            <>
              {!sample && (
              <button onClick={download} aria-label="Export data">
                <Download />
                <span className="footFull">Export data</span>
                <span className="footShort">Export</span>
              </button>
              )}
              <button onClick={printCopy} aria-label="Print page">
                <Printer />
                <span className="footFull">Print page</span>
                <span className="footShort">Print</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => viewPlan(true)}
              aria-label="Print after Premium"
            >
              <Printer />
              <span className="footFull">Print after Premium</span>
              <span className="footShort">Print</span>
            </button>
          )}
        </footer>
      </main>
      <div className="dock" inert={open}>
        {dockItems.map(([label, n, Icon, isActive, href]) => (
          <a
            key={label}
            href={href}
            className={!plans && isActive ? "current" : ""}
            onClick={() => viewPlan(false)}
          >
            <Icon />
            {label}
          </a>
        ))}
      </div>
      <Assistant
        draftFields={!plans && !locked && p > 0 && p !== 68 && fields[0] !== "Mon" ? fields : []}
        onInsertDraft={(index, text) => {
          if (sample || locked || plans || !fields[index] || !text.trim()) return;
          const key = p + "-" + index;
          setData(old => old[key]?.trim() ? old : { ...old, [key]: text.trim() });
        }}
        member={{ ...member, name: data["1-0"] || profileName || member.name }}
        context={{
          page: p,
          month: m,
          title: plans ? "Membership & account" : p === 0 ? "Home" : title,
          onCards: false,
          viewMode: textMode ? "reading" : "founder",
          locked,
          blankFields:
            !locked && p !== 0 && p !== 68 && book[p][2] !== "Mon" && fields.length > 0
              ? fields.filter((_, i) => !data[p + "-" + i]?.trim())
              : [],
        }}
        progress={{
          filledCount: Object.entries(data).filter(
            ([k, v]) => typeof v === "string" && v.trim() && !k.startsWith("art") && !k.startsWith("photo") && !k.startsWith("cardArt"),
          ).length,
          monthCalendarNotes: calendar(m).filter(({ day: d }) => data[start + "date" + d]?.trim()).length,
          monthIntentions: book[start + 1].slice(2).filter((_, i) => data[start + 1 + "-" + i]?.trim()).length,
          monthActions: book[start + 2].slice(2).filter((_, i) => data[start + 2 + "-" + i]?.trim()).length,
          monthReflection: book[start + 3].slice(2).filter((_, i) => data[start + 3 + "-" + i]?.trim()).length,
        }}
        onNavigate={(action) => {
          if (!action) return;
          if (action.mode === "reminders") {
            remind({});
            return;
          }
          if (action.mode === "founder" || action.mode === "interactive") {
            mode(false);
            setFocus(false);
          } else if (action.mode === "reading") {
            mode(true);
            setFocus(false);
          }
          if (action.href === "/?plans=1") {
            viewPlan(true);
            return;
          }
          if (action.href?.startsWith("/#")) {
            viewPlan(false);
            location.hash = action.href.slice(1);
            return;
          }
          if (action.href) {
            window.location.assign(action.href);
          }
        }}
      />
    </div>
  );
}
