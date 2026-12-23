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
  ArrowUpRight,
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
} from "lucide-react";

import { calendar, months, route } from "./planner.mjs";

import Backup from "./Backup.jsx";
import Reader from "./Reader.jsx";
import Wellbeing from "./Wellbeing.jsx";
import Reminders from "./Reminders.jsx";
import mandala from "./mandala.json";
const art = [2, 1, 3, 2];
const colors = ["#af5069", "#deb278", "#72927c", "#89699a", "#47323a"];
function Sketch({ id, data, save }) {
  const ref = useRef(null),
    [color, pick] = useState(colors[0]);
  useEffect(() => {
    let c = ref.current,
      ctx = c.getContext("2d");
    ctx.clearRect(0, 0, c.width, c.height);
    if (data) {
      let im = new Image();
      im.onload = () => ctx.drawImage(im, 0, 0);
      im.src = data;
    }
  }, [data]);
  function draw(e, start) {
    const c = e.currentTarget,
      r = c.getBoundingClientRect(),
      ctx = c.getContext("2d"),
      x = ((e.clientX - r.left) * c.width) / r.width,
      y = ((e.clientY - r.top) * c.height) / r.height;
    if (start) {
      c.setPointerCapture(e.pointerId);
      ctx.beginPath();
      ctx.moveTo(x, y);
    } else if (c.hasPointerCapture(e.pointerId)) {
      ctx.lineWidth = 12;
      ctx.lineCap = "round";
      ctx.strokeStyle = color;
      ctx.lineTo(x, y);
      ctx.stroke();
    }
  }
  return (
    <section className="paper">
      <div className="row">
        {colors.map((c) => (
          <button
            aria-pressed={color===c} aria-label={"Paint " + c}
            key={c}
            style={{
              background: c,
              width: 36,
              height: 36,
              borderRadius: 40,
              color: "white",
            }}
            onClick={() => pick(c)}
          >
            {color === c ? "✓" : ""}
          </button>
        ))}
        <button onClick={() => {if(confirm("Clear this drawing?"))save("")}}>Clear</button>
      </div>
      <div className="sketch">
        {id === 24 ? (
          <svg
            role="img"
            aria-label="Colour your courage"
            viewBox="50 117 320 480"
            dangerouslySetInnerHTML={{ __html: mandala }}
          />
        ) : (
          <img
            alt="Colouring page"
            src={"/image" + { 37: 1, 50: 2, 63: 3 }[id] + ".png"}
          />
        )}
        <canvas
          width="600"
          height="900"
          ref={ref}
          onPointerDown={(e) => draw(e, true)}
          onPointerMove={(e) => draw(e, false)}
          onLostPointerCapture={(e) => save(e.currentTarget.toDataURL())}
        />
      </div>
    </section>
  );
}
export default function Planner({
  book,
  member,
  showPlans,
  sendReminder,
  googleLink,
  founder,
}) {
  const [reading, read] = useState(false);
  const [textMode,mode]=useState(false),[focus,setFocus]=useState(false);
  const [open, toggle] = useState(false);
  const menuButton = useRef(null);
  const reminderDialog = useRef(null);
  const [reminderDate, remind] = useState(null);
  const cardsDialog = useRef(null);
  const [cardUrl, showCard] = useState("");
  function openCards(e) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    toggle(false);
    showCard(e.currentTarget.href);
    cardsDialog.current.showModal();
  }
  const drawer = useRef(null);
  const key = "dearher.2027." + member.id;
  const [plans, viewPlan] = useState(showPlans);
  const premium = member.plan === "premium",
    pending = member.plan === "pending";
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
    const expire = () => {
      if (Date.now() >= member.expires) {try{localStorage.removeItem("dh.offline")}catch{} location.replace("/?login=1");}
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
  }, [member.expires]);

  const [[p, m], setRoute] = useState([0, 0]),
    [data, setData] = useState({}),
    [day, choose] = useState(1),
    [ready, init] = useState(false),
    [status, report] = useState("Opening planner…");
  const cardPrefix="dearher:cards:2027:"+member.id+":";
  useEffect(()=>{
    function pull(e){
      if(!e.key?.startsWith(cardPrefix))return;
      const n=Number(e.key.slice(cardPrefix.length));
      if(n>=1&&n<=12)setData(d=>({...d,["card"+n]:e.newValue||""}));
    }
    window.addEventListener("storage",pull);
    return ()=>window.removeEventListener("storage",pull);
  },[cardPrefix]);
  useEffect(() => {
    function load() {
      setRoute(route(location.hash));
      if (location.hash) viewPlan(false);
      toggle(false);
      choose(1);
      window.scrollTo(0, 0);
    }
    load();
    window.addEventListener("hashchange", load);
    try {
      const cards={};
      for(let i=1;i<=12;i++){
        const note=localStorage.getItem(cardPrefix+i);
        if(note!==null)cards["card"+i]=note;
      }
      setData({
        "1-0": member.name === "Reader" ? "" : member.name,
        ...JSON.parse(localStorage.getItem(key) || "{}"),...cards,
      });
      init(true);
    } catch {
      report("Storage unavailable · export before leaving");
    }
    return () => window.removeEventListener("hashchange", load);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(key, JSON.stringify(data));
      for(let i=1;i<=12;i++){
        const value=data["card"+i];
        if(value!==undefined&&localStorage.getItem(cardPrefix+i)!==value)localStorage.setItem(cardPrefix+i,value);
      }
      report("Saved on this browser");
    } catch {
      report("Storage full · export before leaving");
    }
  }, [data, ready]);
  const set = (k, v) => setData((old) => ({ ...old, [k]: v }));
  const start = months[m],
    month = book[start][0].split(" ")[0],
    week = start + 2,
    [title, subtitle, ...fields] = book[p],
    name = data["1-0"]?.trim().split(/\s+/)[0];
  const order = founder?.order ?? book.map((_, i) => i);
  const position = order.indexOf(p);
  const last = position === order.length - 1;
  const locked =
    book[p].length === 1 || (!reading && !p && book[start].length === 1);
  const nav = [
    ["Home", 0, House],
    ["My vision", 4, Images],
    ["Year at a glance", 5, CalendarDays],
    ["Life areas", 6, Leaf],
    ["Monthly planner", start, BookOpen],
    ["Reflections", start + 3, PenLine],
    ["Letters", 3, Mail],
    ["Notes & dreams", 66, Notebook],
    ["Year in review", 64, Star],
    ["Founder’s letter", 68, Heart],
  ];
  const cardHref = "/cards?month=" + (premium ? m + 1 : 1);
  const url = (n, j = m) => "#" + n + "/" + j;
  const weeks = book[week].slice(2).map((_, i) => week + "-" + i),
    done = weeks.filter((k) => data[k]?.trim() && data[k + "done"]).length;
  function check(k, i) {
    return (
      <label className="tick">
        <input
          type="checkbox"
          aria-label={"Complete week " + (i + 1)}
          disabled={!data[k]?.trim()}
          checked={!!data[k]?.trim() && !!data[k + "done"]}
          onChange={(e) => set(k + "done", e.target.checked)}
        />
        <span>
          <Check size={15} />
        </span>
      </label>
    );
  }
  function field(k, label, rows = 3) {
    return (
      <textarea
        aria-label={label}
        rows={rows}
        value={data[k] || ""}
        placeholder="Write here…"
        onChange={(e) => set(k, e.target.value)}
      />
    );
  }
  function photo(e, k) {
    let file = e.target.files[0];
    if (!file) return;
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
      alert("Choose a JPG, PNG or WebP image.");
    };
    im.src = URL.createObjectURL(file);
  }
  function download() {
    let a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    );
    a.download = "Dear-Her-2027.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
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
      className={focus&&reading&&textMode&&!locked&&!plans?"shell readingFocus":"shell"}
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
        <a className="brand" href={url(0)}>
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
          {nav.flatMap(([label, n, Icon]) => [
            <a
              key={label}
              className={
                p === n ||
                (n === 6 && p > 6 && p < 12) ||
                (n === start && [start + 1, week].includes(p))
                  ? "active"
                  : ""
              }
              href={url(n)}
              onClick={() => toggle(false)}
            >
              <Icon />
              {label}
              {book[n].length === 1 && <small>PRO</small>}
            </a>,
            n === start && (
              <a key="monthly-cards" href={cardHref} onClick={openCards}>
                <GalleryVerticalEnd aria-hidden="true" /> Monthly Cards
              </a>
            ),
          ])}
        </nav>
        <a href={url(2)} className="motto">
          <Flower2 />
          Purpose, grace
          <br />
          and growth.
        </a>
      </aside>
      <dialog ref={reminderDialog} className="reminderDialog" aria-labelledby="reminder-title"
        onClose={() => remind(null)}>
        <Reminders member={member} send={sendReminder} selectedDate={reminderDate} dialog={reminderDialog} />
      </dialog>
      <dialog className="plannerDeck" aria-label="Monthly Cards" ref={cardsDialog}
        onClose={() => showCard("")}>
        <button onClick={() => cardsDialog.current.close()}><ChevronLeft /> Back to planner</button>
        {cardUrl && <iframe title="2027 Monthly Cards" src={cardUrl} />}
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
          <a className="brand mobile" href={url(0)}>
            Dear Her
          </a>
          <small>2027　 /　 INTENTIONAL LIVING</small>
          <a className="profile" aria-label="My planner profile" href={url(1)}>
            <span>{name || "My planner"}</span>{" "}
            <b>{name?.[0]?.toUpperCase() || "♡"}</b>
          </a>
        </header>
        <div className="memberbar">
          <a href="/?print=1#print" style={{alignSelf:"center",paddingBlock:12}}>Order print copy</a>
          <button className="reminderTrigger" onClick={() => remind({})}>
            <Bell aria-hidden="true" /> Reminders
          </button>
          <button onClick={() => viewPlan(true)}>
            {premium
              ? "Premium"
              : pending
                ? "Request pending"
                : "Free edition · Explore Premium"}{" "}
            ↗
          </button>
          <form
            action="/account"
            method="post"
            onSubmit={() => {
              try{localStorage.removeItem("dh.offline")}catch{}
              if (typeof BroadcastChannel === "function")
                new BroadcastChannel("dearher").postMessage("logout");
            }}
          >
            <input type="hidden" name="mode" value="logout" />
            <button>Sign out</button>
          </form>
        </div>
        <Backup member={member} data={data} ready={ready} book={book} replace={setData} download={download}/>
        {founder && !plans && (
          <div className="editionBar">
            <a className="plannerCards" href={cardHref} onClick={openCards}>
              <GalleryVerticalEnd aria-hidden="true" /> Monthly Cards
            </a>
            <button aria-pressed={reading&&textMode} onClick={()=>{mode(true);read(true);setFocus(false);if(!reading&&!p&&book[data.lastRead]?.length>1)location.hash=url(+data.lastRead)}}>{!reading&&!p&&Number(data.lastRead)>0?"Resume reading":"Reading mode"}</button>
            <button aria-pressed={reading&&!textMode} onClick={() => {mode(false);read(!reading);setFocus(false)}}>
              <BookOpen /> {reading ? "Interactive planner" : "Founder Edition"}
            </button>
            {reading && (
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
            )}
          </div>
        )}
        {plans || locked ? (
          <section className="plans">
            <small>DEAR HER / MEMBERSHIP</small>
            <h1>
              {premium
                ? "Your full year is open"
                : pending
                  ? "Request received"
                  : locked
                    ? (p ? title : month) + " is in Premium"
                    : "Choose your edition"}
            </h1>
            <p>
              {pending
                ? "Watch your email for a private quote and payment details. Keep using Free until payment is verified, then refresh."
                : member.email}
            </p>
            {plans && googleLink}
            <div className="split">
              <section className="paper">
                <h3>Free</h3>
                <p>
                  Vision board, annual priorities, faith and gratitude, a letter
                  to yourself and January’s calendar, actions and reflections.
                </p>
                <a className="btn" href="/#0/0" onClick={() => viewPlan(false)}>
                  Open planner
                </a>
              </section>
              <section className="paper">
                <h3>Premium · 2027</h3>
                <p>
                  All twelve months, money, career, wellness, relationships,
                  travel, colouring, notes and year-end review.
                </p>
                {!premium && !pending ? (
                  <form action="/account" method="post">
                    <input type="hidden" name="mode" value="upgrade" />
                    <button className="btn">Request Premium →</button>
                    <p>
                      We email a private quote and payment details to your
                      account email. Access opens after staff verify payment. No online charge.
                    </p>
                  </form>
                ) : (
                  <a className="btn" href="/">
                    {premium ? "Explore your planner" : "Check access"}
                  </a>
                )}
              </section>
            </div>
          </section>
        ) : (
          <article key={p + "-" + m}>
            {reading && textMode ? <Reader book={book} p={p} order={order} data={data} set={set} mode={mode} url={url} member={member} focus={focus} setFocus={setFocus}/> : reading && founder ? (
              <div className="founderView">
                <h1 className="editionTitle">
                  {p ? title : "Dear Her · Becoming Her Best Self"}
                </h1>
                <svg
                  className="founderPage"
                  viewBox={founder.viewBox}
                  aria-label={"Founder Edition page " + (position + 1)}
                  dangerouslySetInnerHTML={{ __html: founder.pages[p] }}
                />
              </div>
            ) : !p ? (
              <>
                <div className="hero">
                  <div>
                    <h1>
                      {name ? "Welcome, " + name : "Dear beautiful woman"}
                    </h1>
                    <p>{book[2][1]}</p>
                    <a className="btn" href={url(week)}>
                      Plan my week <ArrowRight />
                    </a>
                  </div>
                  <img alt="" src="/image2.png" />
                </div>
                <Wellbeing data={data} set={set} m={m} month={month} calendar={calendar} book={book} start={start}/>
                <div className="row month">
                  <h2>{month} 2027</h2>
                  {picker}
                  <a href={url(start)}>
                    View calendar <ArrowRight />
                  </a>
                </div>
                <div className="cards">
                  {["Intentions", "Action plan", "Reflection"].map((s, i) => (
                    <a key={s} href={url(start + i + 1)}>
                      <div className="row">
                        0{i + 1}
                        <ArrowUpRight />
                      </div>
                      <h3>{s}</h3>
                      <p>{book[start + i + 1][1]}</p>
                    </a>
                  ))}
                </div>
                <div className="lower">
                  <section className="paper">
                    <div className="row">
                      <h3>Weekly actions</h3>
                      <span>
                        {done} of {weeks.length} done
                      </span>
                    </div>
                    <progress value={done} max={weeks.length} />
                    {weeks.map((k, i) => (
                      <div className="task" key={k}>
                        {check(k, i)}
                        <input
                          value={data[k] || ""}
                          aria-label={"Week " + (i + 1)}
                          placeholder={"Week " + (i + 1) + "  ·  Add an action"}
                          onChange={(e) => set(k, e.target.value)}
                        />
                      </div>
                    ))}
                  </section>
                  <div className="board">
                    <h3>
                      My vision
                      <br />
                      for 2027
                    </h3>
                    <img src="/image1.png" alt="" />
                    <a className="btn" href={url(4)}>
                      Open board <ArrowRight />
                    </a>
                  </div>
                </div>
              </>
            ) : (
              <>
                {p >= start && p <= start + 3 && (
                  <div className="row">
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
                <h1>{title}</h1>
                <p className="intro">{subtitle}</p>
                {p === 68 ? (
                  <section className="paper letter">
                    {fields.map((s, i) => (
                      <p key={i}>{s}</p>
                    ))}
                  </section>
                ) : p === start ? (
                  <>
                    <div className="tabs">
                      {months.map((n) => (
                        <a
                          key={n}
                          className={p === n ? "on" : ""}
                          href={url(n)}
                        >
                          {book[n][0].slice(0, 3)}
                        </a>
                      ))}
                    </div>
                    <div className="split">
                      <div className="calendar paper">
                        {fields.slice(0, 7).map((s) => (
                          <b key={s}>{s}</b>
                        ))}
                        {calendar(m).map(({ day: d, col }) => (
                          <button
                            key={d} aria-label={d+" "+month+" 2027"} aria-pressed={day===d}
                            style={{ gridColumn: col }}
                            className={
                              (day === d ? "on " : "") +
                              (data[p + "date" + d]?.trim() ? "marked" : "")
                            }
                            onClick={() => choose(d)}
                          >
                            {d}
                          </button>
                        ))}
                      </div>
                      <section className="paper">
                        <h3>
                          {day} {month}
                        </h3>
                        <button className="reminderTrigger" onClick={() => remind({
                          day: "2027-" + String(m + 1).padStart(2, "0") + "-" + String(day).padStart(2, "0"),
                        })}><Bell aria-hidden="true" /> Set reminder</button>
                        <p>Dates to remember</p>
                        {field(p + "date" + day, "Date notes", 7)}
                      </section>
                    </div>
                  </>
                ) : p === 4 ? (
                  <div className="cards vision">
                    {fields.map((s, i) => {
                      let k = "photo" + i;
                      return (
                        <section key={s}>
                          <img
                            alt=""
                            src={data[k] || "/image" + art[i] + ".png"}
                          />
                          <h3>{s}</h3>
                          {field(p + "-" + i, s)}
                          <label className="upload">
                            <Plus />
                            {data[k] ? "Change" : "Add"} photo
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              onChange={(e) => photo(e, k)}
                            />
                          </label>
                          {data[k] && (
                            <button onClick={() => set(k, "")}>
                              Remove photo
                            </button>
                          )}
                        </section>
                      );
                    })}
                  </div>
                ) : !fields.length ? (
                  <Sketch
                    id={p}
                    data={data["art" + p]}
                    save={(v) => set("art" + p, v)}
                  />
                ) : (
                  <>
                    {p >= 5 && p <= 11 && (
                      <div className="tabs">
                        {book.slice(6, 12).map(([s], i) => (
                          <a
                            className={p === i + 6 ? "on" : ""}
                            key={s}
                            href={url(i + 6)}
                          >
                            {s}
                          </a>
                        ))}
                      </div>
                    )}
                    {(p === 3 || p === 65) && (
                      <div className="tabs">
                        <a href={url(3)}>Future me</a>
                        <a href={url(65)}>Letter to 2028</a>
                      </div>
                    )}
                    <div className="split">
                      <div>
                        {fields.map((s, i) => {
                          let k = p + "-" + i;
                          return (
                            <div className="paper prompt" key={k}>
                              <h3>
                                {p === week && check(k, i)}
                                {s}
                              </h3>
                              {field(
                                k,
                                s,
                                p === week ? 1 : fields.length === 1 ? 12 : 3,
                              )}
                            </div>
                          );
                        })}
                      </div>
                      <div className="illustration">
                        <img alt="" src={"/image" + ((p % 3) + 1) + ".png"} />
                        <h3>
                          Purpose, grace
                          <br />
                          and growth.
                        </h3>
                      </div>
                    </div>
                  </>
                )}
              </>
            )}
            {(reading || p !== 0) && (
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
                  {last ? (reading ? "Cover" : "Home") : "Continue"}{" "}
                  <ArrowRight />
                </a>
              </div>
            )}
          </article>
        )}
        <footer>
          <span role="status">{status}</span><a href="/?print=1#help">Help &amp; policies</a>
          <button onClick={download}>
            <Download /> Export data
          </button>
          <button onClick={() => window.print()}>
            <Printer /> Print page
          </button>
        </footer>
      </main>
      <div className="dock" inert={open}>
        {[0, 1, 4, 5, 6].map((j, i) => {
          let [, n, Icon] = nav[j];
          return (
            <a key={j} href={url(n)} className={p === n ? "current" : ""}>
              <Icon />
              {["Home", "Vision", "Planner", "Journal", "Letters"][i]}
            </a>
          );
        })}
      </div>
    </div>
  );
}
