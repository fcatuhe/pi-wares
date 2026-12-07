import { useSettings } from "@getpaseo/plugin/client";
import { useCallback, useMemo } from "react";
import {
  DEFAULT_USAGE_PREFERENCES,
  type UsageDisplayAs,
  type UsagePin,
  type UsagePreferences,
  usagePreferences,
} from "../shared/preferences.ts";
import type { UsageEntry } from "../shared/usage.ts";
import { isUsagePinned, toggleUsagePin } from "./preferences.ts";

/** What usage views need from the preferences: how to read percents, and the pins. */
export interface UsageDisplay {
  displayAs: UsageDisplayAs;
  setDisplayAs: (displayAs: UsageDisplayAs) => void;
  isPinned: (pin: UsagePin) => boolean;
  togglePin: (pin: UsagePin) => void;
  /** Why the preferences cannot be read or saved, else null. */
  error: string | null;
}

/** The host's usage preferences, with pins resolved against the given reports. */
export function useUsageDisplay(reports: readonly UsageEntry[]): { preferences: UsagePreferences; display: UsageDisplay } {
  const settings = useSettings(usagePreferences);
  const preferences = settings.status === "ready" ? settings.values : DEFAULT_USAGE_PREFERENCES;
  const revision = settings.status === "ready" ? settings.revision : null;
  const { save } = settings;
  const update = useCallback(
    (next: UsagePreferences) => {
      if (revision !== null) void save(next, revision);
    },
    [revision, save],
  );
  const setDisplayAs = useCallback((displayAs: UsageDisplayAs) => update({ ...preferences, displayAs }), [preferences, update]);
  const togglePin = useCallback((pin: UsagePin) => update(toggleUsagePin({ preferences, pin, reports })), [preferences, reports, update]);
  const error = settings.status === "error" || settings.status === "invalid" ? settings.error : settings.saveError;
  const display = useMemo<UsageDisplay>(
    () => ({
      displayAs: preferences.displayAs,
      setDisplayAs,
      isPinned: (pin) => isUsagePinned(preferences, pin, reports),
      togglePin,
      error,
    }),
    [error, preferences, reports, setDisplayAs, togglePin],
  );
  return { preferences, display };
}
