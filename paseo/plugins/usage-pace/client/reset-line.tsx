import { Text, View } from "react-native";
import { useSurface } from "./surface.tsx";

/**
 * The reset data of a window or balance: the countdown first, then the exact time. When the line
 * is too narrow the exact time gives way (truncates) and the countdown stays whole.
 */
export function UsageResetLine({
  countdown,
  exactTime,
  atRisk = false,
}: {
  countdown: string | null;
  exactTime: string | null;
  /** The countdown is a runs-out warning rather than a reset. */
  atRisk?: boolean;
}) {
  const { colors } = useSurface();
  if (!countdown) return null;
  const text = { flexShrink: 0, color: colors.foregroundMuted, fontSize: 12, fontWeight: "normal" as const };
  return (
    <View style={{ flexDirection: "row", alignItems: "center" }}>
      <Text style={atRisk ? { ...text, color: colors.statusDanger } : text}>{countdown}</Text>
      {exactTime ? (
        <Text style={[text, { flexShrink: 1 }]} numberOfLines={1} ellipsizeMode="tail">
          {`\u00a0·\u00a0${exactTime}`}
        </Text>
      ) : null}
    </View>
  );
}
