import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveUsageReport } from "../client/model.ts";
import { blend } from "../client/palette.ts";
import { choosePinnedUsageLayout, resolvePinnedUsage } from "../client/pinned.ts";
import { toggleUsagePin } from "../client/preferences.ts";
import type { UsagePreferences } from "../shared/preferences.ts";
import type { UsageEntry, UsageWindow } from "../shared/usage.ts";

const now = Date.parse("2026-10-30T12:00:00Z");

function report(input: { sourceId: string; sourceLabel: string; account?: string; windows: UsageWindow[] }): UsageEntry {
  return {
    id: `${input.sourceId}:${input.account ?? "default"}`,
    account: input.account ? { label: input.account } : {},
    fetchedAt: "2026-01-01T00:00:00.000Z",
    sourceId: input.sourceId,
    sourceLabel: input.sourceLabel,
    report: { status: "available", windows: input.windows },
  };
}

const claude = report({
  sourceId: "claude",
  sourceLabel: "Claude",
  windows: [
    { id: "five-hour", label: "Session", shortLabel: "5h", usedPct: 31 },
    { id: "weekly", label: "Weekly", shortLabel: "wk", usedPct: 80 },
  ],
});
const codex = report({ sourceId: "codex", sourceLabel: "Codex", windows: [{ id: "weekly", label: "Weekly", remainingPct: 88 }] });

function preferences(pins: UsagePreferences["pins"], displayAs: UsagePreferences["displayAs"] = "used"): UsagePreferences {
  return { displayAs, pins };
}

function keys(reports: UsageEntry[], prefs: UsagePreferences): string[] {
  return resolvePinnedUsage(reports, prefs, now).flatMap((source) => source.windows.map((window) => window.key));
}

test("shows meters only when every window's meter fits beside the labels, and drops labels before overflowing", () => {
  const widths = { labelsWidth: 200, percentsWidth: 120, windowCount: 2 };
  assert.equal(choosePinnedUsageLayout({ ...widths, available: 240 }), "meters");
  assert.equal(choosePinnedUsageLayout({ ...widths, available: 239 }), "labels");
  assert.equal(choosePinnedUsageLayout({ ...widths, available: 199 }), "percents");
  assert.equal(choosePinnedUsageLayout({ ...widths, available: null }), "labels");
});

test("defaults to source-wide pins collected from each account", () => {
  const work = report({
    sourceId: "claude",
    sourceLabel: "Claude",
    account: "work",
    windows: [
      { id: "empty", label: "Empty" },
      { id: "weekly", label: "Weekly", usedPct: 90 },
    ],
  });
  const sources = resolvePinnedUsage([claude, codex, work], preferences(null), now);
  assert.deepEqual(
    sources.flatMap((source) => source.windows.map((window) => [window.key, window.percentText])),
    [
      ["claude:default/five-hour", "31%"],
      ["claude:default/weekly", "80%"],
      ["claude:work/weekly", "90%"],
      ["codex:default/weekly", "12%"],
    ],
  );
});

test("defaults to every window the source marks as summary, when it marks any", () => {
  const marked = report({
    sourceId: "claude",
    sourceLabel: "Claude",
    windows: [
      { id: "five_hour", label: "Session", usedPct: 31, summary: true },
      { id: "weekly", label: "Weekly", usedPct: 80, summary: true },
      { id: "weekly_model_fable", label: "Weekly · Fable", usedPct: 0 },
    ],
  });
  assert.deepEqual(keys([marked], preferences(null)), ["claude:default/five_hour", "claude:default/weekly"]);
});

test("the first pin edit snapshots the defaults, and pins replace them", () => {
  const reports = [claude, codex];
  const edited = toggleUsagePin({ preferences: preferences(null), pin: { sourceId: "codex", windowId: "weekly" }, reports });
  assert.deepEqual(edited.pins, [{ sourceId: "claude", windowId: "five-hour" }]);
  assert.deepEqual(keys(reports, edited), ["claude:default/five-hour"]);
  assert.deepEqual(keys(reports, preferences([])), []);
});

test("formats the share left when the user reads usage as remaining", () => {
  const [window] = resolvePinnedUsage([codex], preferences(null, "remaining"), now)[0].windows;
  assert.equal(window.percentText, "88%");
  assert.equal(window.label, "Codex Weekly 88% left");
});

test("a failed report keeps its last successful windows and names each login's problem", () => {
  const entry: UsageEntry = {
    ...codex,
    report: { status: "error", error: "timeout" },
    lastSuccessful: {
      fetchedAt: "2026-10-30T11:00:00Z",
      report: { status: "available", windows: [{ id: "weekly", label: "Weekly", usedPct: 20 }] },
    },
    loginErrors: [
      { harness: "Codex", report: { status: "unavailable", problem: { kind: "rejected", status: 401, refreshedBy: "codex" } } },
    ],
  };
  const resolved = resolveUsageReport(entry, now);
  assert.equal(resolved.retained, true);
  assert.equal(resolved.successfulAt, "2026-10-30T11:00:00Z");
  assert.deepEqual(resolved.messages, ["Codex: Login rejected (HTTP 401). Run codex to refresh it."]);
  assert.deepEqual(
    resolved.windows.map((window) => window.id),
    ["weekly"],
  );
});

test("blends the surfaces Paseo keeps from plugins out of the ones it shares", () => {
  // Paseo's dark theme: surface2 #272A29 and foregroundMuted #A1A5A4 give surface3 #434645.
  assert.equal(blend("#272A29", "#A1A5A4", 0.23), "#434645");
  assert.equal(blend("rgb(0, 0, 0)", "#A1A5A4", 0.23), null);
});
