const DEFAULT_W = 419.528;
const DEFAULT_H = 595.276;

function parseViewBox(viewBox) {
  const parts = String(viewBox || "")
    .trim()
    .split(/\s+/)
    .map(Number);
  return {
    w: parts.length === 4 && parts[2] > 0 ? parts[2] : DEFAULT_W,
    h: parts.length === 4 && parts[3] > 0 ? parts[3] : DEFAULT_H,
  };
}

function pctBox(x, y, w, h, vb) {
  return {
    left: (x / vb.w) * 100,
    top: (y / vb.h) * 100,
    width: (w / vb.w) * 100,
    height: (h / vb.h) * 100,
  };
}

export function founderLayout(svg, page, p, viewBox) {
  if (!svg || !Array.isArray(page) || page.length <= 1) return { kind: "static" };
  const vb = parseViewBox(viewBox);

  // 1. Cover & Founder's letter are read-only
  if (p === 0 || p === 68) return { kind: "static" };

  // 2. Colouring pages (no prompt fields)
  if (page.length === 2) {
    const imgMatch = svg.match(
      /<image[^>]*\bx="([\d.]+)"[^>]*\by="([\d.]+)"[^>]*\bwidth="([\d.]+)"[^>]*\bheight="([\d.]+)"/,
    );
    const box = imgMatch
      ? {
          x: Number(imgMatch[1]),
          y: Number(imgMatch[2]),
          w: Number(imgMatch[3]),
          h: Number(imgMatch[4]),
        }
      : { x: 64, y: 185, w: 292, h: 338 };
    return {
      kind: "colouring",
      vb,
      canvas: { ...box, ...pctBox(box.x, box.y, box.w, box.h, vb) },
    };
  }

  // 3. Calendar pages (day cells + bottom Dates to remember lines)
  if (page[2] === "Mon") {
    const cells = [];
    const cellRe =
      /<rect x="([\d.]+)" y="([\d.]+)" width="(45\.[\d]+)" height="(36\.[\d]+)"[^>]*\/><text[^>]*>(\d{1,2})<\/text>/g;
    let m;
    while ((m = cellRe.exec(svg))) {
      const x = Number(m[1]),
        y = Number(m[2]),
        w = Number(m[3]),
        h = Number(m[4]),
        day = Number(m[5]);
      cells.push({ day, ...pctBox(x, y, w, h, vb) });
    }
    const lines = Array.from(
      svg.matchAll(
        /<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="0\.\d+"[^>]*\/>/g,
      ),
      (r) => ({ x: Number(r[1]), y: Number(r[2]), w: Number(r[3]) }),
    ).sort((a, b) => a.y - b.y);
    let notes = null;
    if (lines.length) {
      const step =
        lines.length > 1 ? lines[1].y - lines[0].y : 22.677;
      const topY = lines[0].y - step;
      const totalH = lines.at(-1).y - topY + 4;
      notes = {
        ...pctBox(lines[0].x, topY, lines[0].w, totalH, vb),
        stepCqw: (step / vb.w) * 100,
        lines: lines.length,
        headerTopPct: ((lines[0].y - step - 12) / vb.h) * 100,
        headerLeftPct: (lines[0].x / vb.w) * 100,
        headerWidthPct: (lines[0].w / vb.w) * 100,
      };
    }
    return { kind: "calendar", vb, cells, notes };
  }

  // 4. Weekly Action Plan pages (5 bordered boxes)
  const actionBoxes = Array.from(
    svg.matchAll(
      /<rect x="([\d.]+)" y="([\d.]+)" width="(311\.[\d]+)" height="(56\.[\d]+)"[^>]*\/>/g,
    ),
    (r) => ({
      x: Number(r[1]),
      y: Number(r[2]),
      w: Number(r[3]),
      h: Number(r[4]),
    }),
  );
  if (actionBoxes.length === page.length - 2 && actionBoxes.length > 0) {
    const boxes = actionBoxes.map((b, i) => {
      const lineY = b.y + 36.85;
      const inputTop = b.y + 18.5;
      const inputH = b.h - 21;
      const step = 18.35;
      return {
        i,
        label: page[i + 2],
        box: pctBox(b.x, b.y, b.w, b.h, vb),
        input: {
          ...pctBox(b.x + 8.5, inputTop, b.w - 17, inputH, vb),
          stepCqw: (step / vb.w) * 100,
        },
        check: pctBox(b.x + b.w - 26, b.y + 5, 20, 18, vb),
        lineY,
      };
    });
    return { kind: "actions", vb, boxes };
  }

  // 5. Standard Ruled Prompt Pages (1, 3, or 4 prompts with horizontal ruled lines)
  const prompts = page.slice(2);
  const rules = Array.from(
    svg.matchAll(
      /<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="0\.\d+"[^>]*\/>/g,
    ),
    (r) => ({ x: Number(r[1]), y: Number(r[2]), w: Number(r[3]) }),
  )
    .filter((r) => r.w > 200)
    .sort((a, b) => a.y - b.y);

  if (!rules.length || !prompts.length) return { kind: "static" };

  // Split ruled lines into contiguous groups separated by gaps larger than 1.35x normal line spacing
  const diffs = [];
  for (let i = 1; i < rules.length; i++) {
    const d = rules[i].y - rules[i - 1].y;
    if (d > 5) diffs.push(d);
  }
  const baseStep = diffs.length ? Math.min(...diffs) : 19.8425;
  const groups = [[rules[0]]];
  for (let i = 1; i < rules.length; i++) {
    if (rules[i].y - rules[i - 1].y > baseStep * 1.35) {
      groups.push([rules[i]]);
    } else {
      groups.at(-1).push(rules[i]);
    }
  }

  const fields = prompts.map((label, i) => {
    const group = groups[i] || groups.at(-1);
    const first = group[0];
    const last = group.at(-1);
    const step =
      group.length > 1 ? group[1].y - group[0].y : baseStep;
    const topY = first.y - step;
    const totalH = last.y - topY + 4;
    return {
      i,
      label,
      lines: group.length,
      stepCqw: (step / vb.w) * 100,
      ...pctBox(first.x, topY, first.w, totalH, vb),
    };
  });

  return { kind: "prompts", vb, fields };
}
