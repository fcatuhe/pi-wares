import { useCallback, useMemo } from "react";
import { type StyleProp, Text, type TextStyle, View } from "react-native";
import type { UsageEntry, UsageReport, UsageWindow } from "../shared/usage.ts";
import { UsageBalanceBar } from "./balance-bar.tsx";
import { Badge, ToolbarButton, TooltipText, UsageSourceIcon } from "./chrome.tsx";
import type { UsageDisplay } from "./display.ts";
import { formatAgo } from "./format.ts";
import { resolveUsageReport } from "./model.ts";
import { useReportRefresh } from "./queries.ts";
import { useRelativeTimeTick, useSurface } from "./surface.tsx";
import { UsageWindowBar } from "./window-bar.tsx";

function statusText(report: UsageReport): string | null {
  if (report.status === "available") return null;
  return report.status === "error" ? "Error" : "Unavailable";
}

export function UsageCard({ entry, display }: { entry: UsageEntry; display: UsageDisplay }) {
  const { colors, compact, native } = useSurface();
  const { refresh, refreshState } = useReportRefresh(entry.id);
  const showsFreshnessInline = native || compact;
  const usage = entry.report;
  const status = statusText(usage);
  const { windows, balances, details, planLabel, successfulAt, retained, messages } = resolveUsageReport(entry);
  const styles = useMemo(() => cardStyles(colors), [colors]);
  const dotColor =
    usage.status === "available" ? colors.statusSuccess : usage.status === "error" ? colors.statusDanger : colors.foregroundMuted;
  const overhang = ((compact ? 32 : 20) - (compact ? 18 : 14)) / 2;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <UsageSourceIcon svg={entry.icon ?? null} size={14} />
        <Text style={styles.name} numberOfLines={1}>
          {entry.sourceLabel}
        </Text>
        {planLabel ? <Badge label={planLabel} /> : null}
        <View style={{ flex: 1 }} />
        {status ? (
          <View style={styles.statusRow}>
            <View style={[styles.statusDot, { backgroundColor: dotColor }]} />
            <Text style={styles.muted}>{status}</Text>
          </View>
        ) : null}
        <ToolbarButton
          label={`Refresh ${entry.sourceLabel}`}
          icon="RotateCw"
          busy={refreshState === "pending"}
          tooltip={<UsageFreshness successfulAt={successfulAt} retained={retained} />}
          tooltipSide="top"
          onPress={refresh}
          style={{ marginRight: -overhang, marginVertical: -overhang }}
        />
      </View>

      {messages.length > 0 ? <Text style={styles.error}>{messages.join("\n")}</Text> : null}

      {windows.length > 0 || balances.length > 0 ? (
        <View style={{ gap: 4 }}>
          {windows.map((window) => (
            <CardWindowBar key={window.id} entry={entry} window={window} retained={retained} display={display} />
          ))}
          {balances.map((balance) => (
            <UsageBalanceBar key={balance.id} balance={balance} retained={retained} />
          ))}
        </View>
      ) : null}

      {details.length > 0 ? (
        <View style={{ gap: 4 }}>
          {details.map((detail) => (
            <View key={detail.id} style={styles.detailRow}>
              <Text style={[styles.muted, { flexShrink: 1 }]} numberOfLines={1}>
                {detail.label}
              </Text>
              <Text style={styles.detailValue} numberOfLines={1}>
                {detail.value}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {entry.account.label || showsFreshnessInline ? (
        <View style={styles.footerRow}>
          <Text style={[styles.muted, { flex: 1 }]} numberOfLines={1}>
            {entry.account.label ?? null}
          </Text>
          {showsFreshnessInline ? (
            <UsageFreshness successfulAt={successfulAt} retained={retained} style={[styles.muted, { flexShrink: 0 }]} />
          ) : null}
        </View>
      ) : null}

      {refreshState === "failed" ? <Text style={styles.error}>Unable to refresh usage</Text> : null}
    </View>
  );
}

function CardWindowBar({
  entry,
  window,
  display,
  retained,
}: {
  retained: boolean;
  entry: UsageEntry;
  window: UsageWindow;
  display: UsageDisplay;
}) {
  const pin = useMemo(() => ({ sourceId: entry.sourceId, windowId: window.id }), [entry.sourceId, window.id]);
  const { togglePin } = display;
  const toggle = useCallback(() => togglePin(pin), [pin, togglePin]);
  return (
    <UsageWindowBar
      window={window}
      retained={retained}
      displayAs={display.displayAs}
      pinnable
      pinned={display.isPinned(pin)}
      onTogglePin={toggle}
      pinLabel={`Pin ${entry.sourceLabel} ${window.label}`}
    />
  );
}

/** Its own component so the relative-time clock re-renders one `<Text>`, not the card. */
function UsageFreshness({ successfulAt, retained, style }: { successfulAt: string | null; retained: boolean; style?: StyleProp<TextStyle> }) {
  const now = useRelativeTimeTick({ enabled: successfulAt != null });
  const relativeTime = formatAgo(successfulAt, now);
  const freshness = relativeTime ? `${retained ? "Last updated" : "Updated"} ${relativeTime}` : "No successful update";
  if (!style) return <TooltipText text={freshness} />;
  return (
    <Text style={style} numberOfLines={1}>
      {freshness}
    </Text>
  );
}

function cardStyles(colors: ReturnType<typeof useSurface>["colors"]) {
  return {
    container: { gap: 12, paddingVertical: 16, paddingHorizontal: 16 },
    header: { flexDirection: "row" as const, alignItems: "center" as const, gap: 8 },
    name: { flexShrink: 1, color: colors.foreground, fontSize: 14 },
    statusRow: { flexDirection: "row" as const, alignItems: "center" as const, gap: 6 },
    statusDot: { width: 8, height: 8, borderRadius: 4 },
    muted: { color: colors.foregroundMuted, fontSize: 12 },
    detailRow: { flexDirection: "row" as const, justifyContent: "space-between" as const, gap: 8 },
    detailValue: { color: colors.foreground, fontSize: 12 },
    error: { color: colors.statusDanger, fontSize: 12, lineHeight: 12 * 1.4 },
    footerRow: { flexDirection: "row" as const, alignItems: "center" as const, gap: 8 },
  };
}
