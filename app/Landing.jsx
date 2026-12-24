import { Flower2, ArrowRight, CalendarDays, Images, Mail, PenLine } from "lucide-react";
import book from "./book.json";
import "./landing.css";
const features = [
  [Images, "Vision board"],
  [CalendarDays, "Monthly plans"],
  [PenLine, "Reflections"],
  [Mail, "Letters"],
];
const prompts = ["What do I want to feel?", book[15][4], book[15][5]];
const photos = [
  "Pink affirmation cards with a cotton pouch",
  "Confidence cards with prompts for work and wellbeing",
  "A journal and planning stickers",
  "An affirmation about giving and receiving love",
  "I believe in myself",
  "A rose-coloured notebook, pen and affirmation cards",
  "Floral affirmation cards on a wooden stand",
];
function Photo({ id }) {
  return (
    <img
      src={"/landing/" + id + ".jpg"}
      loading={id === 5 ? "eager" : "lazy"}
      fetchPriority={id === 5 ? "high" : "auto"}
      alt={photos[id]}
    />
  );
}
function Join({ signedIn = false }) {
  return (
    <a className="join" href={signedIn ? "/" : "/?signup=1"}>
      {signedIn ? "Open my planner" : "Sign up free"}{" "}
      <ArrowRight aria-hidden="true" />
    </a>
  );
}
export default function Landing({ printEdition, help, signedIn = false }) {
  return (
    <div className="welcome">
      <div className="wrap">
        <div className="topline">
          <a className="mark" href="/" aria-label="Dear Her home">
            <i />
            <i />
          </a>
          <b>DEAR HER</b>
          <a className="join" href={signedIn ? "/" : "/?login=1"}>
            {signedIn ? (
              <>
                <span className="ctaFull">← Back to planner</span>
                <span className="ctaShort">← Planner</span>
              </>
            ) : (
              "Sign In"
            )}
          </a>
        </div>
        <main className="front">
          <div className="introRow">
            <div>
              <h1>
                Becoming,
                <br />
                beautifully.
              </h1>
              <p>
                Your 2027 digital planner for a year of purpose, grace and
                growth.
              </p>
              <Join signedIn={signedIn} />
              <a className="paperLink" href="#print">Order a physical copy ↓</a>
            </div>
            <div className="still">
              <Photo id={5} />
            </div>
          </div>
          {printEdition}
          <section id="inside">
            <h2>Inside your planner</h2>
            <div className="features">
              {features.map(([Icon, label]) => (
                <div key={label}>
                  <div>
                    <Icon aria-hidden="true" />
                  </div>
                  <h3>{label}</h3>
                </div>
              ))}
            </div>
          </section>
          <section id="reflect">
            <h2>A moment to reflect</h2>
            <div className="prompts">
              {prompts.map((s, i) => (
                <div key={s}>
                  <Photo id={[4, 6, 3][i]} />
                  <p>{s}</p>
                </div>
              ))}
            </div>
          </section>
          <section id="year">
            <h2>Your year at a glance</h2>
            <div className="gallery">
              {[2, 1, 0].map((id) => (
                <Photo key={id} id={id} />
              ))}
            </div>
            <div className="themes">
              {book
                .filter((p) => p[2] === "Mon")
                .map(([label, theme]) => (
                  <div key={label}>
                    <b>{label.split(" ")[0]}</b>
                    <span>{theme.split("•")[0]}</span>
                  </div>
                ))}
            </div>
            <div className="offer" id="free">
              <Join signedIn={signedIn} />
              <p>
                Start with January, your vision board and a letter to your
                future self.
                <br />
                No card required. Premium unlocks the full year.
              </p>
            </div>
          </section>
          <section className="cardProduct">
            <a
              href={signedIn ? "/cards" : "/?signup=1&cards=1"}
              className="deckCover"
              aria-label={signedIn ? "Open Monthly Cards" : "Sign up for Monthly Cards"}
            >
              <span>DEAR HER</span>
              <Flower2 aria-hidden="true" />
              <strong>Monthly<br />Cards</strong>
              <span>2027</span>
            </a>
            <div>
              <h2>Monthly Cards</h2>
              <p>Sign up free to open January’s card. Read a verse, flip the card and write what’s on your heart.</p>
              <a className="join" href={signedIn ? "/cards" : "/?signup=1&cards=1"}>
                {signedIn ? "Open Monthly Cards" : "Explore the cards"}{" "}
                <ArrowRight aria-hidden="true" />
              </a>
            </div>
          </section>
        {help}
        </main>
      </div>
      <footer>
        <div className="wrap">
          <div>
            <b>DEAR HER</b>
            <p>Purpose. Grace. Growth.</p>
          </div>
          <div>
            <strong>Planner</strong>
            <a href="#inside">Features</a>
            <a href="#reflect">Reflections</a>
            <a href="#year">2027 collection</a>
          </div>
          <div>
            <strong>Membership</strong>
            {signedIn ? (
              <>
                <a href="/">Open my planner</a>
                <a href="/?plans=1">Manage membership</a>
              </>
            ) : (
              <>
                <a href="#free">Free edition</a>
                <a href="/?signup=1">Sign Up</a>
                <a href="/?login=1">Sign In</a>
              </>
            )}
          </div>
          <div>
            <strong>Help</strong>
            <a href="#help">Support &amp; policies</a>
            <a href="/?reset=1">Reset password</a>
            <details>
              <summary>Where are my notes?</summary>
              <p>
                Planner entries start on this browser. Turn on cloud sync under Backup &amp; offline, or export a JSON file and restore it on another device. Open the planner after writing a card note to include it in your backup.
              </p>
            </details>
          </div>
        </div>
      </footer>
    </div>
  );
}
