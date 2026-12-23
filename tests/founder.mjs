import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import founder from "../app/founder.json" with { type: "json" };
import book from "../app/book.json" with { type: "json" };
import { edition } from "../app/accounts.mjs";
import { founderLayout } from "../app/founder-layout.mjs";
import { CARD_DIMENSIONS, CARD_LAYOUT, CARD_PALETTE } from "../app/cards/card-layout.mjs";
import cardImages from "../app/cards/images.json" with { type: "json" };
import cardText from "../app/cards/text.json" with { type: "json" };
import { valid } from "../app/records.mjs";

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
test("Interactive Founder Edition maps every page accurately to its original layout", () => {
  const counts = { static: 0, prompts: 0, actions: 0, calendar: 0, colouring: 0 };
  for (let i = 0; i < book.length; i++) {
    const layout = founderLayout(founder.pages[i], book[i], i, founder.viewBox);
    counts[layout.kind]++;
    if (i === 0 || i === 68) {
      assert.equal(layout.kind, "static", `page ${i}`);
    } else if ([24, 37, 50, 63].includes(i)) {
      assert.equal(layout.kind, "colouring", `page ${i}`);
      assert.ok(layout.canvas.width > 40 && layout.canvas.height > 40);
    } else if (book[i][2] === "Mon") {
      assert.equal(layout.kind, "calendar", `page ${i}`);
      assert.equal(layout.cells.length, book[i].slice(9, -1).length, `calendar days page ${i}`);
      assert.ok(layout.notes && layout.notes.lines === 3, `calendar notes page ${i}`);
    } else if (book[i][0].endsWith("action plan")) {
      assert.equal(layout.kind, "actions", `page ${i}`);
      assert.equal(layout.boxes.length, 5, `action boxes page ${i}`);
    } else {
      assert.equal(layout.kind, "prompts", `page ${i}`);
      assert.equal(layout.fields.length, book[i].length - 2, `prompt count page ${i}`);
      for (const f of layout.fields) {
        assert.ok(f.left > 0 && f.width > 50 && f.height > 5 && f.stepCqw > 3, `prompt geometry page ${i}`);
      }
    }
  }
  assert.deepEqual(counts, {
    static: 2,
    prompts: 39,
    actions: 12,
    calendar: 12,
    colouring: 4,
  });
});
test("Monthly Cards interactive layout aligns with all 12 cards and sync validation", () => {
  assert.equal(cardImages.length, 24);
  assert.equal(cardText.length, 24);
  assert.equal(CARD_DIMENSIONS.w, 994);
  assert.equal(CARD_DIMENSIONS.h, 1400);
  assert.ok(CARD_LAYOUT.canvas.left > 5 && CARD_LAYOUT.canvas.width > 75);
  assert.ok(CARD_LAYOUT.canvas.top > 10 && CARD_LAYOUT.canvas.top + CARD_LAYOUT.canvas.height < CARD_LAYOUT.lines.top);
  assert.equal(CARD_LAYOUT.lines.count, 3);
  assert.ok(CARD_LAYOUT.lines.stepCqw > 6 && CARD_LAYOUT.lines.left > 10 && CARD_LAYOUT.lines.width > 70);
  assert.ok(CARD_PALETTE.length >= 5);
  assert.equal(valid({ card1: "Begin with courage", cardArt1: "data:image/png;base64,AAAA" }), true);
  assert.equal(valid({ cardArt1: "javascript:alert(1)" }), false);
});
