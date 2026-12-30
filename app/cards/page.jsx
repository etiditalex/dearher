import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { user } from "../storage.mjs";
import { paidCopy, trialOpen } from "../trial.mjs";
import { latest } from "../vault.mjs";
import images from "./images.json";
import text from "./text.json";
import Deck from "./Deck";
import "./cards.css";

export const metadata = {
  title: "Monthly Cards 2027 | Dear Her",
  description:
    "A monthly collection of scripture, affirmations and illustrated prompts by Kibandi Esther.",
};
export default async function Cards({ searchParams }) {
  const member = await user((await cookies()).get("dh_session")?.value);
  if (!member) redirect("/?signup=1&cards=1");
  const n = Number((await searchParams).month);
  const month = Number.isInteger(n) && n >= 1 && n <= 12 ? n : 1;
  const index = (month - 1) * 2;
  const premium = paidCopy(member.plan);
  const trialEnded = !premium && !trialOpen(member.joined);
  const unlocked = premium || (month === 1 && !trialEnded);
  const cloud = await latest(member.id).catch(() => ({ rev: 0, data: null }));
  const cloudData = cloud?.data || {};
  const initialNoted = {};
  for (let i = 1; i <= 12; i++) {
    if (cloudData["card" + i]?.trim() || cloudData["cardArt" + i]) {
      initialNoted[i] = true;
    }
  }
  const initialNote = unlocked ? cloudData["card" + month] || "" : "";
  const initialArt = unlocked ? cloudData["cardArt" + month] || "" : "";
  return (
    <Deck
      key={month}
      month={month}
      premium={premium}
      reader={member.id}
      member={{
        id: member.id,
        name: cloudData["1-0"] || member.name,
        plan: member.plan,
        joined: member.joined,
        expires: member.expires,
      }}
      title={text[index][2]}
      images={unlocked ? images.slice(index, index + 2) : []}
      copy={unlocked ? text.slice(index, index + 2) : []}
      initialNote={initialNote}
      initialArt={initialArt}
      initialNoted={initialNoted}
    />
  );
}
