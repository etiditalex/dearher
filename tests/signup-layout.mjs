import assert from "node:assert/strict";
import test from "node:test";
test("Signup vase stays in frame and clear of the quote", () => {
  for (const [w, h] of [
    [320, 250],
    [360, 290],
    [390, 310],
    [430, 320],
    [540, 360],
    [320, 568],
    [375, 812],
    [390, 844],
    [430, 932],
    [568, 320],
    [667, 375],
    [760, 550],
    [768, 1024],
    [820, 1180],
    [1024, 768],
    [1280, 720],
    [1366, 768],
    [1440, 900],
    [1920, 1080],
    [2560, 1080],
  ]) {
    const landscape = w >= 560 && h <= 500 && w > h,
      stacked = w <= 760 && !landscape;
    const width = stacked ? w : landscape ? w * 0.4 : w * 0.5635;
    const height = stacked
      ? Math.max(150, Math.min(206, h * 0.24))
      : landscape
        ? h
        : Math.max(h, 600);
    const scale =
      (stacked
        ? Math.min(0.52 * width, 1.21 * height)
        : Math.min(width, 0.85 * height)) / 850;
    // Bounds measured on the original 1512 by 982 signup reference.
    const top = height - (982 - 545) * scale,
      bottom = height - (982 - 910) * scale,
      right = 400 * scale;
    assert.ok(top > 0 && bottom < height && right < width, w + "px");
    assert.ok(
      stacked ? right < 0.37 * width : top > 0.3 * height,
      w + "px quote clearance",
    );
  }
});
