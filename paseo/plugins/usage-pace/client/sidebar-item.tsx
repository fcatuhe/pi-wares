import type { PluginSidebarItemProps } from "@getpaseo/plugin/client";
import { SidebarRow } from "@getpaseo/plugin/client/ui";
import { Fragment, useCallback, useMemo, useState } from "react";
import { type LayoutChangeEvent, Pressable, type PressableStateCallbackType, Text, View } from "react-native";
import type { UsageDisplayAs } from "../shared/preferences.ts";
import { UsageSourceIcon } from "./chrome.tsx";
import { useUsageDisplay } from "./display.ts";
import { UsageMeter } from "./meter.tsx";
import { choosePinnedUsageLayout, METER_GAP, MIN_METER_WIDTH, type PinnedUsageLayout, type PinnedUsageSource, resolvePinnedUsage } from "./pinned.ts";
import { useSummaryReports } from "./queries.ts";
import { UsageSurfaceProvider, useHostSurface, useRelativeTimeTick, useSurface } from "./surface.tsx";
import { UsageModal } from "./usage-modal.tsx";

/**
 * The sidebar footer's usage entry: each summary window's source icon, meter and percent, or a
 * plain Usage row while no summary window has data. Pressing it opens the Usage modal.
 */
export function UsageSidebarItem(props: PluginSidebarItemProps) {
  const surface = useHostSurface(props);
  return (
    <UsageSurfaceProvider value={surface}>
      <UsageSidebarEntry />
    </UsageSurfaceProvider>
  );
}

function UsageSidebarEntry() {
  const reports = useSummaryReports();
  const { preferences } = useUsageDisplay(reports);
  const now = useRelativeTimeTick({ enabled: true });
  const sources = useMemo(() => resolvePinnedUsage(reports, preferences, now), [now, preferences, reports]);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const openUsage = useCallback(() => {
    setMounted(true);
    setOpen(true);
  }, []);
  const closeUsage = useCallback(() => setOpen(false), []);
  return (
    <>
      {sources.length === 0 ? (
        <SidebarRow icon="Gauge" label="Usage" onPress={openUsage} />
      ) : (
        <PinnedUsageTrigger label="Usage" sources={sources} displayAs={preferences.displayAs} onPress={openUsage} />
      )}
      {mounted ? <UsageModal open={open} onClose={closeUsage} /> : null}
    </>
  );
}

function pinnedUsageLabel(label: string, sources: readonly PinnedUsageSource[]): string {
  const windows = sources.flatMap((source) => source.windows);
  return `${label}: ${windows.map((window) => window.label).join(", ")}`;
}

function layoutWidth(event: LayoutChangeEvent): number {
  return event.nativeEvent.layout.width;
}

/**
 * One line: each account's icon, then per window a meter and "31% 5h". Off-screen copies measure
 * the line with labels and with percents alone; the richest layout that fits is shown, and what
 * it leaves out takes no space at all.
 */
function PinnedUsageTrigger({
  label,
  sources,
  displayAs,
  onPress,
}: {
  label: string;
  sources: readonly PinnedUsageSource[];
  displayAs: UsageDisplayAs;
  onPress: () => void;
}) {
  const { colors } = useSurface();
  const [available, setAvailable] = useState<number | null>(null);
  const [labelsWidth, setLabelsWidth] = useState<number | null>(null);
  const [percentsWidth, setPercentsWidth] = useState<number | null>(null);
  const handleAvailableLayout = useCallback((event: LayoutChangeEvent) => setAvailable(layoutWidth(event)), []);
  const handleLabelsLayout = useCallback((event: LayoutChangeEvent) => setLabelsWidth(layoutWidth(event)), []);
  const handlePercentsLayout = useCallback((event: LayoutChangeEvent) => setPercentsWidth(layoutWidth(event)), []);
  const layout = choosePinnedUsageLayout({
    available,
    labelsWidth,
    percentsWidth,
    windowCount: sources.reduce((count, source) => count + source.windows.length, 0),
  });
  const triggerStyle = ({ hovered }: PressableStateCallbackType & { hovered?: boolean }) =>
    hovered ? [styles.trigger, { backgroundColor: colors.sidebarHover }] : styles.trigger;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={pinnedUsageLabel(label, sources)} style={triggerStyle}>
      <View style={styles.line} onLayout={handleAvailableLayout}>
        <PinnedUsageLine sources={sources} layout={layout} displayAs={displayAs} />
      </View>
      <View style={styles.measure} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
        <View style={styles.measured} onLayout={handleLabelsLayout}>
          <PinnedUsageLine sources={sources} layout="labels" displayAs={displayAs} />
        </View>
        <View style={styles.measured} onLayout={handlePercentsLayout}>
          <PinnedUsageLine sources={sources} layout="percents" displayAs={displayAs} />
        </View>
      </View>
    </Pressable>
  );
}

/** The line's items as direct children of one row, so every meter shares the leftover width equally. */
function PinnedUsageLine({
  sources,
  layout,
  displayAs,
}: {
  sources: readonly PinnedUsageSource[];
  layout: PinnedUsageLayout;
  displayAs: UsageDisplayAs;
}) {
  const { colors } = useSurface();
  return sources.map((source, sourceIndex) => (
    <Fragment key={source.key}>
      <View style={sourceIndex === 0 ? null : styles.sourceGap}>
        <UsageSourceIcon svg={source.icon} size={14} />
      </View>
      {source.windows.map((window, windowIndex) => {
        const leadStyle = windowIndex === 0 ? styles.iconGap : styles.windowGap;
        return (
          <Fragment key={window.key}>
            {layout === "meters" ? (
              <View style={[styles.meterSlot, leadStyle]}>
                <UsageMeter percent={window.percent} tone={window.tone} pace={window.pace} displayAs={displayAs} quiet />
              </View>
            ) : null}
            <Text style={[styles.percent, { color: colors.foreground }, layout === "meters" ? null : leadStyle]} numberOfLines={1}>
              {window.percentText}
              {layout === "percents" || window.shortLabel === "" ? null : (
                <Text style={{ color: colors.foregroundMuted }}>{` ${window.shortLabel}`}</Text>
              )}
            </Text>
          </Fragment>
        );
      })}
    </Fragment>
  ));
}

const styles = {
  trigger: {
    width: "100%" as const,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    overflow: "hidden" as const,
    minHeight: 28,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  line: { flex: 1, minWidth: 0, flexDirection: "row" as const, alignItems: "center" as const, overflow: "hidden" as const },
  measure: { position: "absolute" as const, top: 0, left: 0, width: 10_000, opacity: 0 },
  measured: { alignSelf: "flex-start" as const, flexDirection: "row" as const, alignItems: "center" as const },
  sourceGap: { marginLeft: 12 },
  iconGap: { marginLeft: 6 },
  windowGap: { marginLeft: 8 },
  meterSlot: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: MIN_METER_WIDTH, marginRight: METER_GAP },
  percent: { flexShrink: 0, fontSize: 12, fontVariant: ["tabular-nums" as const] },
};
