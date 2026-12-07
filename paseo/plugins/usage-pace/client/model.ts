import type { UsageDisplayAs } from "../shared/preferences.ts";
import type { UsageEntry, UsageProblem, UsageReport, UsageWindow } from "../shared/usage.ts";
import { formatAgo } from "./format.ts";

export function usedPercent(window: UsageWindow): number | null {
  if (window.usedPct != null) return window.usedPct;
  if (window.remainingPct != null) return 100 - window.remainingPct;
  return null;
}

/** The percent a window shows under the user's used/remaining preference. */
export function displayPercent(window: UsageWindow, displayAs: UsageDisplayAs): number | null {
  if (displayAs === "used") return usedPercent(window);
  if (window.remainingPct != null) return window.remainingPct;
  const used = usedPercent(window);
  return used == null ? null : 100 - used;
}

/**
 * A window row's accessible label: what pinning it pins, then what the row shows. The row is a
 * checkbox, so its checked state says whether it is pinned: "Pin Claude Session, 31% · resets in 2h".
 */
export function usageWindowRowLabel(input: { pinLabel: string; value: string; trailing: string | null | undefined }): string {
  const summary = input.trailing ? `${input.value} · ${input.trailing}` : input.value;
  return `${input.pinLabel}, ${summary}`;
}

/** A user-requested refresh of one report. The previous report stays on screen throughout. */
export type UsageRefresh = "idle" | "pending" | "failed";

export function resolveUsageRefresh(mutation: { isPending: boolean; error: unknown }): UsageRefresh {
  if (mutation.isPending) return "pending";
  if (mutation.error) return "failed";
  return "idle";
}

/**
 * A host's report list with one report swapped for its refreshed copy, in place.
 * `null` means the daemon no longer knows the ID, so the report leaves the list.
 */
export function replaceReport(reports: readonly UsageEntry[], reportId: string, refreshed: UsageEntry | null): UsageEntry[] {
  if (!refreshed) return reports.filter((report) => report.id !== reportId);
  return reports.map((report) => (report.id === reportId ? refreshed : report));
}

/** What a host's usage surface shows. */
export type UsageView =
  | { kind: "off"; message: string }
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; reports: UsageEntry[]; isRefreshing: boolean };

export function resolveUsageView(input: {
  enabled?: boolean;
  hostLabel: string;
  query: { data: UsageEntry[] | undefined; error: unknown; isFetching: boolean };
}): UsageView {
  const { query } = input;
  if (input.enabled === false) return { kind: "off", message: `Usage is off on ${input.hostLabel}.` };
  if (query.data) return { kind: "ready", reports: query.data, isRefreshing: query.isFetching };
  if (query.error) return { kind: "error", message: errorMessage(query.error) };
  return { kind: "loading" };
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Current outcome owns messages; only a successful poll owns values and freshness. */
export function resolveUsageReport(entry: UsageEntry, now = Date.now()) {
  const available = entry.report.status === "available";
  const snapshot = available ? null : (entry.lastSuccessful ?? null);
  const content = entry.report.status === "available" ? entry.report : (snapshot?.report ?? null);
  const messages: string[] = [];
  if (!available) {
    if (entry.loginErrors) messages.push(...entry.loginErrors.map((login) => `${login.harness}: ${usageProblemText(login.report, now)}`));
    else messages.push(usageProblemText(entry.report, now));
  }
  return {
    windows: content?.windows ?? [],
    balances: content?.balances ?? [],
    details: content?.details ?? [],
    planLabel: content?.planLabel ?? null,
    successfulAt: available ? (entry.successfulAt ?? entry.fetchedAt) : (snapshot?.fetchedAt ?? null),
    retained: snapshot !== null,
    messages,
  };
}

function usageProblemText(report: UsageReport, now: number): string {
  if (report.status === "error") return report.error;
  if (report.status === "unavailable") return problemText(report.problem, now);
  return "";
}

function problemText(problem: UsageProblem, now: number): string {
  if (problem.kind === "no_quota") return problem.detail;
  const remedy = problem.refreshedBy ? `Run ${problem.refreshedBy} to refresh it.` : "Sign in again.";
  if (problem.kind === "rejected") return `Login rejected (HTTP ${problem.status}). ${remedy}`;
  return `Login expired ${formatAgo(problem.expiresAt, now)}. ${remedy}`;
}
