import { usePaseo, useRpc } from "@getpaseo/plugin/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { listUsage, readReport, type UsageEntry } from "../shared/usage.ts";
import { replaceReport, resolveUsageRefresh, resolveUsageView, type UsageRefresh, type UsageView } from "./model.ts";
import { useSurface } from "./surface.tsx";

const REPORTS_STALE_TIME_MS = 60_000;
const REPORTS_REFETCH_INTERVAL_MS = 5 * 60_000;
const NO_REPORTS: UsageEntry[] = [];

function reportsKey(hostId: string) {
  return ["usage-pace", hostId, "reports"] as const;
}

function settingKey(hostId: string) {
  return ["usage-pace", hostId, "setting"] as const;
}

/** Whether the host checks usage at all: the daemon's `usage.enabled`, shared by every device. */
export function useUsageSetting() {
  const { host } = useSurface();
  const paseo = usePaseo();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: settingKey(host.id),
    queryFn: async () => (await paseo.config.get()).config.usage?.enabled !== false,
  });
  const mutation = useMutation({
    mutationFn: async (enabled: boolean) => (await paseo.config.patch({ usage: { enabled } })).config.usage?.enabled !== false,
    onSuccess: (enabled) => queryClient.setQueryData(settingKey(host.id), enabled),
  });
  const { mutate } = mutation;
  const turnOn = useCallback(() => mutate(true), [mutate]);
  return {
    enabled: query.data === true,
    ready: query.isSuccess,
    error: query.error ?? mutation.error,
    setEnabled: mutate,
    turnOn,
  };
}

function useReportsQuery({ enabled, poll }: { enabled: boolean; poll: boolean }) {
  const { host } = useSurface();
  const list = useRpc(listUsage);
  return useQuery({
    queryKey: reportsKey(host.id),
    queryFn: async () => (await list({ refresh: false })).entries,
    enabled,
    staleTime: REPORTS_STALE_TIME_MS,
    refetchInterval: poll ? REPORTS_REFETCH_INTERVAL_MS : false,
  });
}

/** The reports the sidebar summary shows, polled while it is mounted; none until they load. */
export function useSummaryReports(): UsageEntry[] {
  const setting = useUsageSetting();
  const query = useReportsQuery({ enabled: setting.enabled, poll: true });
  return setting.enabled ? (query.data ?? NO_REPORTS) : NO_REPORTS;
}

/** The host's usage as the Usage modal shows it, with Refresh all. */
export function useHostUsage(): { view: UsageView; refresh: () => void; refreshFailed: boolean } {
  const { host } = useSurface();
  const setting = useUsageSetting();
  const query = useReportsQuery({ enabled: setting.enabled, poll: false });
  const list = useRpc(listUsage);
  const queryClient = useQueryClient();
  const refreshAll = useMutation({
    mutationFn: async () => (await list({ refresh: true })).entries,
    onSuccess: (entries) => queryClient.setQueryData(reportsKey(host.id), entries),
  });
  const { mutate } = refreshAll;
  const refresh = useCallback(() => mutate(), [mutate]);
  const view = resolveUsageView({
    hostLabel: host.label,
    enabled: setting.ready ? setting.enabled : undefined,
    query: { data: query.data, error: query.error, isFetching: query.isFetching || refreshAll.isPending },
  });
  return { view, refresh, refreshFailed: refreshAll.isError };
}

/** Refreshes one report. The result replaces its card in place. */
export function useReportRefresh(reportId: string): { refresh: () => void; refreshState: UsageRefresh } {
  const { host } = useSurface();
  const read = useRpc(readReport);
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: async () => (await read({ id: reportId })).entry,
    onSuccess: (entry) => {
      queryClient.setQueryData<UsageEntry[]>(reportsKey(host.id), (reports) =>
        reports ? replaceReport(reports, reportId, entry) : reports,
      );
    },
  });
  const { mutate } = mutation;
  const refresh = useCallback(() => mutate(), [mutate]);
  return { refresh, refreshState: resolveUsageRefresh(mutation) };
}
