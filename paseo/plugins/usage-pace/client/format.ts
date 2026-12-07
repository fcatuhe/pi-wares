import type { UsageDisplayAs } from "../shared/preferences.ts";
import type { UsageBalanceUnit } from "../shared/usage.ts";

export function clampPct(value: number): number {
  return Math.max(0, Math.min(100, value));
}

export function formatPct(value: number, locale?: string): string {
  return new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 }).format(clampPct(value) / 100);
}

/** A localized percentage that says whether it is used or remaining. */
export function formatDisplayPct(value: number, displayAs: UsageDisplayAs, locale?: string): string {
  const percentage = formatPct(value, locale);
  return displayAs === "used" ? `${percentage} used` : `${percentage} left`;
}

type DurationUnit = "minutes" | "hours" | "days";
interface DurationPart {
  unit: DurationUnit;
  count: number;
}
/** Two units, floored, so a countdown keeps moving: "2d 23h", "4h 59m", "37m". */
type RelativeDuration = { kind: "now" } | { kind: "remaining"; parts: DurationPart[] };

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const UNIT_SUFFIX: Record<DurationUnit, string> = { days: "d", hours: "h", minutes: "m" };

function formatCount(value: number): string {
  return new Intl.NumberFormat().format(value);
}

function relativeDuration(iso: string, now: number): RelativeDuration | null {
  const diffMs = new Date(iso).getTime() - now;
  if (!Number.isFinite(diffMs)) return null;
  return durationOf(diffMs);
}

function durationOf(diffMs: number): RelativeDuration {
  if (diffMs <= 0) return { kind: "now" };
  const days = Math.floor(diffMs / DAY_MS);
  const hours = Math.floor((diffMs % DAY_MS) / HOUR_MS);
  const minutes = Math.floor((diffMs % HOUR_MS) / MINUTE_MS);
  if (days > 0) return remaining({ unit: "days", count: days }, { unit: "hours", count: hours });
  if (hours > 0) return remaining({ unit: "hours", count: hours }, { unit: "minutes", count: minutes });
  return remaining({ unit: "minutes", count: minutes });
}

/** The major unit, plus the minor one unless it is zero. */
function remaining(major: DurationPart, minor?: DurationPart): RelativeDuration {
  return { kind: "remaining", parts: minor && minor.count > 0 ? [major, minor] : [major] };
}

function formatRelativeDuration(duration: Extract<RelativeDuration, { kind: "remaining" }>): string {
  return duration.parts.map((part) => `${formatCount(part.count)}${UNIT_SUFFIX[part.unit]}`).join(" ");
}

export function formatResetLabel(iso: string | null | undefined, retained = false, now = Date.now()): string | null {
  if (!iso) return null;
  const rel = relativeDuration(iso, now);
  if (!rel) return null;
  if (rel.kind === "now" && retained) return "Reset time passed";
  if (rel.kind === "now") return "resetting now";
  return `resets in ${formatRelativeDuration(rel)}`;
}

/**
 * When a window resets on the clock: "3:00 PM" within a day, "Fri 3:00 PM" within a week,
 * "Oct 31, 3:00 PM" after that. Nothing for a time that has passed, where the countdown already says so.
 */
export function formatResetTime(iso: string | null | undefined, now = Date.now()): string | null {
  if (!iso) return null;
  const at = new Date(iso);
  const diffMs = at.getTime() - now;
  if (!Number.isFinite(diffMs) || diffMs <= 0) return null;
  const time = formatTimeOfDay(at);
  if (diffMs < DAY_MS) return time;
  if (diffMs < 7 * DAY_MS) return `${at.toLocaleDateString(undefined, { weekday: "short" })} ${time}`;
  return `${at.toLocaleDateString(undefined, { month: "short", day: "numeric" })}, ${time}`;
}

function formatTimeOfDay(date: Date): string {
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(date);
}

export function formatRunsOutLabel(iso: string | null | undefined, now = Date.now()): string | null {
  if (!iso) return null;
  const rel = relativeDuration(iso, now);
  if (!rel) return null;
  return runsOutText(rel);
}

/** The runs-out countdown for a span measured from now, as pace projects it. */
export function formatRunsOutIn(ms: number): string {
  return runsOutText(durationOf(ms));
}

function runsOutText(rel: RelativeDuration): string {
  if (rel.kind === "now") return "runs out now";
  return `runs out in ${formatRelativeDuration(rel)}`;
}

export function formatAgo(iso: string | null | undefined, now = Date.now()): string | null {
  if (!iso) return null;
  const diffMs = now - new Date(iso).getTime();
  if (!Number.isFinite(diffMs)) return null;
  if (diffMs < 60_000) return "just now";
  const diffMinutes = Math.floor(diffMs / 60_000);
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays > 0) return `${formatCount(diffDays)}d ago`;
  if (diffHours > 0) return `${formatCount(diffHours)}h ago`;
  return `${formatCount(diffMinutes)}m ago`;
}

/** A balance amount as the device's language writes it: "$1,234.50", "12,345". */
export function formatAmount(value: number, unit: UsageBalanceUnit, locale?: string): string {
  switch (unit) {
    case "usd":
      return new Intl.NumberFormat(locale, { style: "currency", currency: "USD" }).format(value);
    case "tokens":
      return new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 }).format(value);
    default:
      return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);
  }
}
