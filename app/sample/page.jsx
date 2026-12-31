import Planner from "../Planner.jsx";
import founder from "../founder.json";
import book from "../book.json";
import { SAMPLE_MEMBER, sampleYear } from "../sample-year.mjs";

export const metadata = {
  title: "Sample 2027 Planner | Dear Her",
  description:
    "A fully written sample of the Dear Her 2027 planner, with every month planned.",
};

export default function SamplePlanner() {
  const data = sampleYear();
  return (
    <Planner
      sample
      member={SAMPLE_MEMBER}
      initialCloud={{ rev: 0, data }}
      book={book}
      founder={{
        order: founder.order,
        viewBox: founder.viewBox,
        pages: founder.pages,
      }}
    />
  );
}
