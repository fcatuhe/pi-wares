import { defineSettings } from "@getpaseo/plugin";
import { z } from "zod";

const pin = z.object({ sourceId: z.string(), windowId: z.string() });

export const usagePreferences = defineSettings({
  id: "usage",
  scope: "host",
  version: 1,
  schema: z.object({
    displayAs: z.enum(["used", "remaining"]).default("used"),
    pins: z.array(pin).nullable().default(null),
  }),
});

export type UsagePreferences = z.infer<typeof usagePreferences.schema>;
export type UsageDisplayAs = UsagePreferences["displayAs"];
export type UsagePin = z.infer<typeof pin>;

export const DEFAULT_USAGE_PREFERENCES: UsagePreferences = { displayAs: "used", pins: null };
