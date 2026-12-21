import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import founder from "../app/founder.json" with { type: "json" };
import book from "../app/book.json" with { type: "json" };
import { edition } from "../app/accounts.mjs";

test("Founder Edition follows PowerPoint presentation order and page numbering", () => {
  if (existsSync("source.pptx"))
    assert.equal(
      createHash("sha256").update(readFileSync("source.pptx")).digest("hex"),
      founder.source,
    );
  assert.deepEqual(founder.order, [
    0,
    1,
    68,
    ...Array.from({ length: 66 }, (_, i) => i + 2),
  ]);
  const clean = (s) =>
    s.replaceAll("&amp;", "&").replaceAll("&#x27;", "'").replace(/\s+/g, "");
  for (const [index, id] of founder.order.entries()) {
    const svg = founder.pages[id];
    const rendered = Array.from(
      svg.matchAll(/<text [^>]*>(.*?)<\/text>/g),
      (m) => m[1],
    );
    const footer = rendered.find((t) => t.startsWith("PURPOSE  /"));
    assert.equal(Number(footer.trim().slice(-2)), index + 1);
    assert.equal(
      clean(
        rendered
          .filter((t) => t !== footer && !t.startsWith("D E A R  H E R   /"))
          .join(""),
      ),
      clean(book[id].join("")),
      String(index + 1),
    );
    assert.doesNotMatch(svg, /<script|onload=|javascript:|<foreignObject/i);
  }
});
test("The cover and four colouring designs match their source pages", () => {
  for (const [i, n] of [
    [0, 4],
    [37, 1],
    [50, 2],
    [63, 3],
  ])
    assert.ok(founder.pages[i].includes("/image" + n + ".png"));
  assert.equal(founder.pages[24].match(/<ellipse /g).length, 37);
  assert.equal(edition(book, "free")[68].length, book[68].length);
});
