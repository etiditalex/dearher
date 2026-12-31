import images from "../../cards/images.json";
import text from "../../cards/text.json";
import Deck from "../../cards/Deck";
import "../../cards/cards.css";
import { SAMPLE_MEMBER, sampleNoted, sampleYear } from "../../sample-year.mjs";

export const metadata = {
  title: "Sample Monthly Cards 2027 | Dear Her",
  description:
    "Sample monthly card notes from a fully planned Dear Her 2027 year.",
};

export default async function SampleCards({ searchParams }) {
  const n = Number((await searchParams).month);
  const month = Number.isInteger(n) && n >= 1 && n <= 12 ? n : 1;
  const index = (month - 1) * 2;
  const data = sampleYear();
  return (
    <Deck
      key={month}
      sample
      month={month}
      premium
      reader={SAMPLE_MEMBER.id}
      member={SAMPLE_MEMBER}
      title={text[index][2]}
      images={images.slice(index, index + 2)}
      copy={text.slice(index, index + 2)}
      initialNote={data["card" + month] || ""}
      initialArt=""
      initialNoted={sampleNoted()}
    />
  );
}
