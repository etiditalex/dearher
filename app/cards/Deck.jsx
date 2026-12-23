"use client";
import { useRef, useState, useEffect } from "react";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Eraser,
  LockKeyhole,
  Maximize2,
  Palette,
  Printer,
  Undo2,
  X,
} from "lucide-react";
import {
  CARD_BRUSHES,
  CARD_LAYOUT,
  CARD_PALETTE,
} from "./card-layout.mjs";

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
}) {
  const canvasRef = useRef(null);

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
    if (!reader) return;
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
    if (!reader) return;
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
          onChange={onNote}
          style={{
            left: CARD_LAYOUT.lines.left + "%",
            top: CARD_LAYOUT.lines.top + "%",
            width: CARD_LAYOUT.lines.width + "%",
            height: CARD_LAYOUT.lines.height + "%",
            "--step": CARD_LAYOUT.lines.stepCqw + "cqw",
          }}
        />
      )}
    </div>
  );
}

export default function Deck({ month, premium, reader, title, images, copy }) {
  const [embedded, setEmbedded] = useState(false);
  const [noted, setNoted] = useState({});
  const [view, setView] = useState("spread");
  const [zoomSide, setZoomSide] = useState(1);
  const [note, write] = useState("");
  const [art, setArt] = useState("");
  const [status, report] = useState("");
  const [color, pick] = useState(CARD_PALETTE[0][0]);
  const [brush, setBrush] = useState(CARD_BRUSHES[1][0]);
  const [erasing, setErasing] = useState(false);
  const [history, setHistory] = useState([]);
  const dialog = useRef(null);

  const prefix = "dearher:cards:2027:" + reader + ":";
  const artPrefix = prefix + "art:";
  const key = prefix + month;
  const artKey = artPrefix + month;
  const open = images.length > 0;
  const promptText = copy[1]?.[1] || "Monthly reflection";

  useEffect(() => {
    setEmbedded(window.self !== window.top);
  }, []);

  useEffect(() => {
    setHistory([]);
    if (!reader) return;
    try {
      const found = {};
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
        write(localStorage.getItem(key) || "");
        setArt(localStorage.getItem(artKey) || "");
        report("Saved here. Open your planner to sync if enabled.");
      }
    } catch {
      if (open) {
        report("Browser storage unavailable. Copy your words before leaving.");
      }
    }
  }, [reader, prefix, artPrefix, key, artKey, open]);

  useEffect(() => {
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
  }, [key, artKey, prefix, artPrefix]);

  function saveNote(e) {
    const value = e.target.value;
    write(value);
    setNoted((old) => ({ ...old, [month]: Boolean(value.trim() || art) }));
    try {
      localStorage.setItem(key, value);
      report("Saved here. Open your planner to sync if enabled.");
    } catch {
      report("Not saved. Copy your words before leaving.");
    }
  }

  function persistArt(nextArt) {
    setArt(nextArt);
    setNoted((old) => ({ ...old, [month]: Boolean(note.trim() || nextArt) }));
    try {
      if (nextArt) localStorage.setItem(artKey, nextArt);
      else localStorage.removeItem(artKey);
      report("Saved here. Open your planner to sync if enabled.");
    } catch {
      report("Storage full. Colouring could not be saved.");
    }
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

  const showFront = view === "spread" || view === "front";
  const showBack = view === "spread" || view === "back";

  const colourToolbar = open && reader && (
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
    <div className="monthly">
      {!embedded && (
        <div className="mcTop">
          <a href="/">DEAR HER</a>
          <div className="mcTopLinks">
            {reader && !premium && <a href="/?plans=1">Membership</a>}
            <a href={reader ? "/" : "/?login=1&cards=1"}>
              {reader ? "Open planner ↗" : "Sign in ↗"}
            </a>
          </div>
        </div>
      )}
      <main>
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
            href={"/cards?month=" + Math.max(1, month - 1)}
            aria-label="Previous month"
            aria-disabled={month <= 1 || undefined}
          >
            <ChevronLeft aria-hidden="true" />
          </a>
          <div className="mcMonths">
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
          <a
            className={"mcStep" + (month >= 12 ? " isDisabled" : "")}
            href={"/cards?month=" + Math.min(12, month + 1)}
            aria-label="Next month"
            aria-disabled={month >= 12 || undefined}
          >
            <ChevronRight aria-hidden="true" />
          </a>
        </nav>

        {!premium && (
          <p className="mcTierNote">
            January is free. February to December are Premium.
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
                  <Palette aria-hidden="true" /> Back · Colour &amp; Write
                </button>
              </div>
              <div className="mcActionGroup">
                <button
                  type="button"
                  className="mcActionBtn"
                  onClick={() => openZoom(view === "front" ? 0 : 1)}
                >
                  <Maximize2 aria-hidden="true" /> Enlarge
                </button>
                <button
                  type="button"
                  className="mcActionBtn"
                  onClick={() => window.print()}
                >
                  <Printer aria-hidden="true" /> Print
                </button>
              </div>
            </div>

            {showBack && colourToolbar}

            <p className="mcHint">
              {showBack
                ? "Colour the illustration and click any ruled line below it to write directly on your card."
                : "Read your monthly affirmation, or switch to Spread / Back to colour and reflect."}
            </p>

            <div className={"mcSpread" + (view === "spread" ? " isSpread" : " isSingle")}>
              {showFront && (
                <figure className="mcCardSlot">
                  <figcaption className="mcSlotHead">
                    <span>Front · Affirmation</span>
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
                    <span>Back · A Moment For Me</span>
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
                  <InteractiveCardBack
                    src={images[1]}
                    alt={copy[1].join(" ")}
                    prompt={promptText}
                    note={note}
                    onNote={saveNote}
                    art={art}
                    onCommitArt={persistArt}
                    onStartStroke={pushHistory}
                    color={color}
                    brush={brush}
                    erasing={erasing}
                    reader={reader}
                    inputId="reflection"
                  />
                </figure>
              )}
            </div>

            {reader ? (
              <div className="mcStatus" role="status">
                {status}
              </div>
            ) : (
              <div className="mcGuestPrompt">
                <p>Keep a monthly reflection and artwork alongside each card.</p>
                <a className="mcLink" target="_top" href="/?signup=1&cards=1">
                  Sign up free
                </a>
              </div>
            )}

            <details className="mcTextDetails">
              <summary>Read card as text</summary>
              <div className="mcTextBody">
                <p className="mcTextCopy">{copy[0].slice(3).join(" ")}</p>
                <p className="mcTextPrompt">
                  <strong>Prompt:</strong> {promptText}
                </p>
              </div>
            </details>

            <dialog
              ref={dialog}
              className="mcZoomDialog"
              aria-label="Enlarged monthly card"
              onClick={(e) => {
                if (e.target === e.currentTarget) dialog.current.close();
              }}
            >
              <div className="mcZoomBar">
                <div className="mcModeSwitch" role="group" aria-label="Enlarged card side">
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
              <p>Premium includes all twelve cards.</p>
              <a
                className="mcLink"
                target="_top"
                href={reader ? "/?plans=1" : "/?signup=1&cards=1"}
              >
                {reader ? "View Premium" : "Sign up free"}
              </a>
              <a className="mcReturnLink" href="/cards">
                Return to January
              </a>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
