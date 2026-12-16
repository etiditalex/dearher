import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("Login preserves the complete visible chair across screen sizes", () => {
  const css = readFileSync("app/access.css", "utf8");
  assert.match(css, /login\.jpg\) right bottom \/ 177\.882353% auto/);
  assert.doesNotMatch(css, /\.returning \.photo\s*\{[^}]*display:\s*none/);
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
        : landscape
          ? h
          : Math.max(h, 600);
    const photo = stacked
      ? Math.min(width * 0.51, height * 1.21)
      : Math.min(width, height * 0.85);
    const scale = photo / 850;
    const offset = stacked ? width - photo : (width - photo) / 2;
    // Approximate chair bounds, including the legs at the bottom of the source.
    const left = offset + (940 - 662) * scale,
      right = offset + (1245 - 662) * scale;
    const top = height - (982 - 615) * scale;
    assert.ok(
      left >= 0 && right <= width && top > 0 && 700 * scale <= height,
      w + "px",
    );
    assert.ok(
      stacked ? left > 0.59 * width : top > 0.3 * height,
      w + "px quote",
    );
    assert.ok(
      left >= offset + photo * 0.31 && right < offset + photo * 0.91,
      w + "px fade",
    );
  }
});
