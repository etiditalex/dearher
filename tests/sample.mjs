import test from "node:test";
import assert from "node:assert/strict";
import { months } from "../app/planner.mjs";
import { valid } from "../app/records.mjs";
import { sampleNoted, sampleYear } from "../app/sample-year.mjs";
import book from "../app/book.json" with { type: "json" };

test("Sample year fills every 2027 planner page, calendar day, and monthly card", () => {
  const data = sampleYear();
  assert.equal(valid(data), true);
  assert.equal(data["1-0"], "Amina Wanjiku");
  assert.ok(data["5-0"].includes("Steadiness"));
  assert.ok(data["7-0"].includes("120,000"));
  assert.ok(data["64-0"]);
  assert.ok(data["65-2"]);
  assert.ok(data["67-0"]);
  for (let month = 0; month < 12; month++) {
    const start = months[month];
    const days = new Date(2027, month + 1, 0).getDate();
    assert.ok(data[start + 1 + "-0"], MONTH(month) + " intentions");
    assert.ok(data[start + 2 + "-0"], MONTH(month) + " actions");
    assert.ok(data[start + 3 + "-0"], MONTH(month) + " reflection");
    assert.ok(data[start + "-" + (book[start].length - 3)]);
    for (let week = 0; week < 5; week++) {
      assert.ok(data[start + 2 + "-" + week], MONTH(month) + " week " + (week + 1));
      assert.equal(data[start + 2 + "-" + week + "done"], true);
    }
    for (let day = 1; day <= days; day++) {
      assert.ok(data[start + "date" + day], MONTH(month) + " " + day);
      const key =
        String(month + 1).padStart(2, "0") + String(day).padStart(2, "0");
      assert.ok(data["mood" + key]);
    }
    assert.ok(data["card" + (month + 1)]);
  }
  assert.equal(Object.keys(sampleNoted()).length, 12);
});

function MONTH(month) {
  return [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ][month];
}
