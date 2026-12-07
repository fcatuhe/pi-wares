import assert from "node:assert/strict";
import { test } from "node:test";
import { formatResetLabel, formatRunsOutIn } from "../client/format.ts";
import { outlookLabel, paceLabel, paceLine, paceTone, windowDurationMs, windowPace } from "../client/pace.ts";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const now = Date.parse("2026-10-30T12:00:00Z");

function weekly(usedPct: number, untilReset: number, id = "weekly") {
  return { id, label: "Weekly", usedPct, resetsAt: new Date(now + untilReset).toISOString() };
}

test("under the elapsed share is in reserve and lasts until reset", () => {
  const pace = windowPace(weekly(40, 3.5 * DAY), now);
  assert.ok(pace);
  assert.equal(pace.stage, "reserve");
  assert.equal(paceLine(pace), "Pace: 10% in reserve · Lasts until reset");
});

test("over the elapsed share is in deficit and runs out before reset", () => {
  const pace = windowPace(weekly(60, 3.5 * DAY), now);
  assert.ok(pace);
  assert.equal(paceLabel(pace), "10% in deficit");
  // 60% in 3.5 days leaves 40% for 3.5 * 40 / 60 = 2.33 days.
  assert.equal(outlookLabel(pace), "Runs out in 2d 8h");
});

test("within two points is on pace", () => {
  const pace = windowPace(weekly(51.5, 3.5 * DAY), now);
  assert.equal(pace?.stage, "on_pace");
  assert.equal(paceLabel(pace!), "On pace");
});

test("tones the bar green up to 2 points over pace, yellow up to 12, red beyond", () => {
  // Half the week has elapsed, so the elapsed share is 50%.
  const tone = (used: number) => paceTone(windowPace(weekly(used, 3.5 * DAY), now)!);
  assert.equal(tone(20), "success");
  assert.equal(tone(52), "success");
  assert.equal(tone(53), "warning");
  assert.equal(tone(62), "warning");
  assert.equal(tone(63), "danger");
  assert.equal(tone(95), "danger");
});

test("hides the pace early in the window, once exhausted, and for unknown windows", () => {
  assert.equal(windowPace({ ...weekly(1, 4.9 * HOUR), id: "five_hour" }, now), null);
  assert.equal(windowPace(weekly(100, 2 * DAY), now), null);
  assert.equal(windowPace(weekly(30, 2 * DAY, "rolling"), now), null);
  assert.equal(windowPace(weekly(30, 8 * DAY), now), null);
});

test("reads the window length from its id", () => {
  const reset = Date.parse("2026-11-01T00:00:00Z");
  assert.equal(windowDurationMs("five_hour", reset), 5 * HOUR);
  assert.equal(windowDurationMs("code_review:weekly", reset), 7 * DAY);
  assert.equal(windowDurationMs("weekly_model_fable", reset), 7 * DAY);
  assert.equal(windowDurationMs("gpt-5:86400s", reset), DAY);
  assert.equal(windowDurationMs("monthly", reset), 31 * DAY);
});

test("counts down in two units at most, dropping a unit that is zero, like Paseo", () => {
  const at = (ms: number) => new Date(now + ms).toISOString();
  assert.equal(formatResetLabel(at(43 * 60_000), false, now), "resets in 43m");
  assert.equal(formatResetLabel(at(2 * HOUR), false, now), "resets in 2h");
  assert.equal(formatResetLabel(at(HOUR + 12 * 60_000), false, now), "resets in 1h 12m");
  assert.equal(formatResetLabel(at(4 * DAY + 23 * HOUR + 59 * 60_000), false, now), "resets in 4d 23h");
  assert.equal(formatResetLabel(at(-1), true, now), "Reset time passed");
  assert.equal(formatRunsOutIn(30_000), "runs out in 0m");
  assert.equal(formatRunsOutIn(0), "runs out now");
});
