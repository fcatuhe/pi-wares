import { Icon } from "@getpaseo/plugin/client/ui";
import { useMemo } from "react";
import { Pressable, Text, View } from "react-native";
import type { UsageDisplayAs } from "../shared/preferences.ts";
import type { UsageTone, UsageWindow } from "../shared/usage.ts";
import { TooltipBubble, TooltipText, useHoverTooltip } from "./chrome.tsx";
import { formatDisplayPct, formatResetLabel, formatResetTime, formatRunsOutLabel } from "./format.ts";
import { UsageMeter } from "./meter.tsx";
import { displayPercent, usageWindowRowLabel } from "./model.ts";
import { type Pace, paceLine, windowPace } from "./pace.ts";
import { UsageResetLine } from "./reset-line.tsx";
import { useRelativeTimeTick, useSurface } from "./surface.tsx";
import { windowTone } from "./tone.ts";

export function UsageWindowBar({
  window,
  displayAs,
  pinnable,
  pinned,
  onTogglePin,
  pinLabel,
  retained = false,
}: {
  retained?: boolean;
  window: UsageWindow;
  displayAs: UsageDisplayAs;
  /** Whether the row pins the window to the sidebar. When false the row is a plain bar. */
  pinnable: boolean;
  pinned: boolean;
  onTogglePin: () => void;
  /** What the row pins, naming the source and window: "Pin Claude Session". */
  pinLabel: string;
}) {
  const shownPct = displayPercent(window, displayAs);
  const tone = windowTone(window);

  const now = useRelativeTimeTick({ enabled: window.runsOutAt != null || window.resetsAt != null });
  const isAtRisk = window.runsOutAt != null && window.shortfallPct != null && (!retained || Date.parse(window.runsOutAt) > now);
  const countdown = isAtRisk ? formatRunsOutLabel(window.runsOutAt, now) : formatResetLabel(window.resetsAt, retained, now);
  const exactTime = isAtRisk ? null : formatResetTime(window.resetsAt, now);
  const pace = retained ? null : windowPace(window, now);

  const value = shownPct != null ? formatDisplayPct(shownPct, displayAs) : "—";
  const accessibilityState = useMemo(() => ({ checked: pinned }), [pinned]);
  const content = { label: window.label, value, countdown, exactTime, isAtRisk, percent: shownPct ?? 0, tone, pace, displayAs, pinned };

  if (!pinnable) {
    return (
      <View style={rowStyle}>
        <WindowRowContent {...content} pinnable={false} />
      </View>
    );
  }

  return (
    <Pressable
      onPress={onTogglePin}
      accessibilityRole="checkbox"
      accessibilityLabel={usageWindowRowLabel({ pinLabel, value, trailing: [countdown, exactTime].filter(Boolean).join(" · ") })}
      accessibilityState={accessibilityState}
      aria-checked={pinned}
      style={rowStyle}
    >
      <WindowRowContent {...content} pinnable />
    </Pressable>
  );
}

function WindowRowContent({
  label,
  value,
  countdown,
  exactTime,
  isAtRisk,
  percent,
  tone,
  pace,
  displayAs,
  pinnable,
  pinned,
}: {
  label: string;
  value: string;
  countdown: string | null;
  exactTime: string | null;
  isAtRisk: boolean;
  percent: number;
  tone: UsageTone;
  pace: Pace | null;
  displayAs: UsageDisplayAs;
  pinnable: boolean;
  pinned: boolean;
}) {
  const { colors } = useSurface();
  return (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Text style={{ flex: 1, color: colors.foreground, fontSize: 12, fontWeight: "500" }} numberOfLines={1}>
          {label}
        </Text>
        <Text style={{ flexShrink: 0, color: colors.foreground, fontSize: 12 }} numberOfLines={1}>
          {value}
        </Text>
        {pinnable ? <UsagePinGlyph pinned={pinned} /> : null}
      </View>
      <UsageMeter percent={percent} tone={tone} pace={pace} displayAs={displayAs} />
      <UsageResetLine countdown={countdown} exactTime={exactTime} atRisk={isAtRisk} />
      {pace ? (
        <Text style={{ color: colors.foregroundMuted, fontSize: 12 }} numberOfLines={1}>
          {paceLine(pace)}
        </Text>
      ) : null}
    </>
  );
}

function UsagePinGlyph({ pinned }: { pinned: boolean }) {
  const { colors } = useSurface();
  const hover = useHoverTooltip();
  return (
    <View style={{ width: 12, alignItems: "center" }} onPointerEnter={hover.show} onPointerLeave={hover.hide}>
      <Icon icon={{ svg: pinned ? PINNED_SVG : PIN_SVG }} size={12} color={pinned ? colors.foreground : colors.foregroundMuted} />
      {hover.shown ? (
        <TooltipBubble side="top">
          <TooltipText text={pinned ? "Unpin" : "Pin"} />
        </TooltipBubble>
      ) : null}
    </View>
  );
}

const rowStyle = { gap: 3, paddingVertical: 6 };

const PIN_PATHS =
  '<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>';
const pinSvg = (fill: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${PIN_PATHS}</svg>`;
const PIN_SVG = pinSvg("none");
const PINNED_SVG = pinSvg("currentColor");
