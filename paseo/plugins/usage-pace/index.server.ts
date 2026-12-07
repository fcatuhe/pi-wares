import type { PluginServerContext } from "@getpaseo/plugin/server";
import { listReports, refreshReport } from "./server/usage.ts";
import { usagePreferences } from "./shared/preferences.ts";
import { listUsage, readReport } from "./shared/usage.ts";

export default function contribute(server: PluginServerContext) {
  server.registerSettings(usagePreferences);
  server.handle(listUsage, listReports);
  server.handle(readReport, refreshReport);
  return () => {};
}
