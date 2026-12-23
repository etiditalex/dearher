import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { user } from "../storage.mjs";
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
  const premium = member.plan === "premium";
  const unlocked = month === 1 || premium;
  return (
    <Deck
      key={month}
      month={month}
      premium={premium}
      reader={member.id}
      member={{
        id: member.id,
        name: member.name,
        plan: member.plan,
        expires: member.expires,
      }}
      title={text[index][2]}
      images={unlocked ? images.slice(index, index + 2) : []}
      copy={unlocked ? text.slice(index, index + 2) : []}
    />
  );
}
