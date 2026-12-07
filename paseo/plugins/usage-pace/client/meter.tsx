import { useMemo } from "react";
import { type StyleProp, View, type ViewStyle } from "react-native";
import type { UsageDisplayAs } from "../shared/preferences.ts";
import type { UsageTone } from "../shared/usage.ts";
import { clampPct } from "./format.ts";
import { type Pace, paceTone } from "./pace.ts";
import { paceColor, toneColor } from "./palette.ts";
import { useSurface } from "./surface.tsx";

/**
 * A window's share as a bar, coloured by its tone. `quiet` fills it with a surface colour instead,
 * for summaries where a row of coloured bars would be noise. The caller sizes the track.
 * With a pace, a tick in the accent marks the share of the window that has elapsed, and the fill
 * takes the pace's colour, quiet or not.
 */
export function UsageMeter({
  percent,
  tone,
  quiet = false,
  pace = null,
  displayAs = "used",
  style,
}: {
  percent: number;
  tone: UsageTone;
  quiet?: boolean;
  pace?: Pace | null;
  displayAs?: UsageDisplayAs;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useSurface();
  const fillWidth = clampPct(percent);
  const styles = useMemo(() => {
    const fill = pace ? paceColor(colors, paceTone(pace)) : quiet ? colors.surface4 : toneColor(colors, tone);
    const tickAt = pace ? clampPct(displayAs === "used" ? pace.expectedPct : 100 - pace.expectedPct) : null;
    return {
      frame: { height: 6 },
      track: { ...absoluteFill, borderRadius: 3, backgroundColor: colors.surface3, overflow: "hidden" as const },
      fill: { height: "100%" as const, borderRadius: 9999, backgroundColor: fill, width: `${fillWidth}%` as const },
      tick:
        tickAt === null
          ? null
          : {
              position: "absolute" as const,
              top: -2,
              bottom: -2,
              width: 2,
              marginLeft: -1,
              borderRadius: 1,
              left: `${tickAt}%` as const,
              backgroundColor: colors.accent,
            },
    };
  }, [colors, displayAs, fillWidth, pace, quiet, tone]);
  return (
    <View style={[styles.frame, style]}>
      <View style={styles.track}>
        <View style={styles.fill} />
      </View>
      {styles.tick ? <View style={styles.tick} /> : null}
    </View>
  );
}

const absoluteFill = { position: "absolute" as const, top: 0, right: 0, bottom: 0, left: 0 };
