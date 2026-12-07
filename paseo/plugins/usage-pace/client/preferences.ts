import type { UsagePin, UsagePreferences } from "../shared/preferences.ts";
import type { UsageEntry } from "../shared/usage.ts";
import { displayPercent } from "./model.ts";

function samePin(a: UsagePin, b: UsagePin): boolean {
  return a.sourceId === b.sourceId && a.windowId === b.windowId;
}

/** The only owner of default and customized pin selection, shared by every usage surface. */
export function effectiveUsagePins(preferences: UsagePreferences, reports: readonly UsageEntry[]): UsagePin[] {
  if (preferences.pins !== null) return preferences.pins;
  const pins: UsagePin[] = [];
  for (const entry of reports) {
    if (entry.report.status !== "available") continue;
    const withPercent = entry.report.windows.filter((window) => displayPercent(window, preferences.displayAs) !== null);
    const marked = withPercent.filter((window) => window.summary);
    for (const window of marked.length > 0 ? marked : withPercent.slice(0, 1)) {
      const pin = { sourceId: entry.sourceId, windowId: window.id };
      if (!pins.some((existing) => samePin(existing, pin))) pins.push(pin);
    }
  }
  return pins;
}

export function isUsagePinned(preferences: UsagePreferences, pin: UsagePin, reports: readonly UsageEntry[]): boolean {
  return effectiveUsagePins(preferences, reports).some((pinned) => samePin(pinned, pin));
}

/** The first edit snapshots the displayed defaults before toggling one window. */
export function toggleUsagePin({
  preferences,
  pin,
  reports,
}: {
  preferences: UsagePreferences;
  pin: UsagePin;
  reports: readonly UsageEntry[];
}): UsagePreferences {
  const selected = effectiveUsagePins(preferences, reports);
  const pins = selected.some((existing) => samePin(existing, pin))
    ? selected.filter((existing) => !samePin(existing, pin))
    : [...selected, { sourceId: pin.sourceId, windowId: pin.windowId }];
  return { ...preferences, pins };
}
