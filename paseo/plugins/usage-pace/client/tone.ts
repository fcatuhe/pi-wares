import type { UsageTone, UsageWindow } from "../shared/usage.ts";
import { usedPercent } from "./model.ts";

/** The source's tone for a window, or one derived from how much of it is used. */
export function windowTone(window: UsageWindow): UsageTone {
  if (window.tone) return window.tone;
  const usedPct = usedPercent(window);
  if (usedPct == null) return "default";
  if (usedPct > 90) return "danger";
  if (usedPct >= 70) return "warning";
  return "default";
}
