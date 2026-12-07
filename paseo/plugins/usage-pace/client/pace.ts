import type { UsageWindow } from "../shared/usage.ts";
import { clampPct, formatRunsOutIn } from "./format.ts";
import { usedPercent } from "./model.ts";

export type PaceStage = "on_pace" | "reserve" | "deficit";
export type PaceTone = "success" | "warning" | "danger";

export interface Pace {
  expectedPct: number;
  deltaPct: number;
  stage: PaceStage;
  runsOutInMs: number | null;
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

// INFO: fc 30oct26 ports CodexBar's UsagePace, with its thresholds: hide before 3% of the window, call within 2 points on pace
export function windowPace(window: UsageWindow, now: number): Pace | null {
  const used = usedPercent(window);
  if (used == null || !window.resetsAt) return null;
  const resetsAt = Date.parse(window.resetsAt);
  const duration = windowDurationMs(window.id, resetsAt);
  if (duration == null || Number.isNaN(resetsAt)) return null;

  const untilReset = resetsAt - now;
  if (untilReset <= 0 || untilReset > duration) return null;
  const elapsed = duration - untilReset;
  const expectedPct = (elapsed / duration) * 100;
  const actual = clampPct(used);
  if (actual >= 100 || expectedPct < 3) return null;

  const deltaPct = actual - expectedPct;
  return { expectedPct, deltaPct, stage: stageOf(deltaPct), runsOutInMs: runsOutIn(actual, elapsed, untilReset) };
}

export function windowDurationMs(id: string, resetsAt: number): number | null {
  const period = id.slice(id.lastIndexOf(":") + 1);
  const seconds = /^(\d+)s$/.exec(period);
  if (seconds) return Number(seconds[1]) * 1000;
  if (period === "five_hour") return 5 * HOUR;
  if (period.startsWith("weekly")) return 7 * DAY;
  if (period.startsWith("daily")) return DAY;
  if (period.startsWith("monthly")) return resetsAt - oneMonthBefore(resetsAt);
  return null;
}

function oneMonthBefore(at: number): number {
  const date = new Date(at);
  date.setUTCMonth(date.getUTCMonth() - 1);
  return date.getTime();
}

function stageOf(deltaPct: number): PaceStage {
  if (Math.abs(deltaPct) <= 2) return "on_pace";
  return deltaPct > 0 ? "deficit" : "reserve";
}

export function paceTone(pace: Pace): PaceTone {
  if (pace.deltaPct <= 2) return "success";
  return pace.deltaPct <= 12 ? "warning" : "danger";
}

function runsOutIn(actual: number, elapsed: number, untilReset: number): number | null {
  if (actual === 0) return null;
  const left = ((100 - actual) / actual) * elapsed;
  return left >= untilReset ? null : left;
}

/** "Pace: 6% in reserve · Lasts until reset", or "Pace: 9% in deficit · Runs out in 1h 20m". */
export function paceLine(pace: Pace): string {
  return `Pace: ${paceLabel(pace)} · ${outlookLabel(pace)}`;
}

export function paceLabel(pace: Pace): string {
  const delta = Math.round(Math.abs(pace.deltaPct));
  if (pace.stage === "on_pace" || delta === 0) return "On pace";
  return pace.stage === "deficit" ? `${delta}% in deficit` : `${delta}% in reserve`;
}

export function outlookLabel(pace: Pace): string {
  if (pace.runsOutInMs == null) return "Lasts until reset";
  const runsOut = formatRunsOutIn(pace.runsOutInMs);
  return runsOut.charAt(0).toUpperCase() + runsOut.slice(1);
}
