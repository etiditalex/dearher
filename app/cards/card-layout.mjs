export const CARD_DIMENSIONS = { w: 994, h: 1400 };

function pctBox(x, y, w, h) {
  return {
    x,
    y,
    w,
    h,
    left: Number(((x / CARD_DIMENSIONS.w) * 100).toFixed(3)),
    top: Number(((y / CARD_DIMENSIONS.h) * 100).toFixed(3)),
    width: Number(((w / CARD_DIMENSIONS.w) * 100).toFixed(3)),
    height: Number(((h / CARD_DIMENSIONS.h) * 100).toFixed(3)),
  };
}

// Measured directly from the 994x1400 monthly card back artwork:
// - Botanical illustration spans x:122..869, y:235..935 inside the gold frame.
// - Three horizontal ruled lines sit at x:123..869, y:1145, 1211.5, 1277.5 (step 66.25px).
export const CARD_LAYOUT = {
  canvas: pctBox(88, 200, 818, 770),
  lines: {
    ...pctBox(123, 1078.75, 746, 219.25),
    stepCqw: Number(((66.25 / CARD_DIMENSIONS.w) * 100).toFixed(3)),
    count: 3,
  },
};

export const CARD_PALETTE = [
  ["#d79da6", "Dusty rose"],
  ["#b86d7d", "Deep rose"],
  ["#c9a987", "Warm sand"],
  ["#9b9e82", "Sage"],
  ["#88a0b0", "Mist blue"],
  ["#d9c17e", "Soft gold"],
  ["#6c4a55", "Plum"],
];

export const CARD_BRUSHES = [
  [10, "Fine"],
  [22, "Medium"],
  [38, "Bold"],
];
