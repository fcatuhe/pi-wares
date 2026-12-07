import { Icon } from "@getpaseo/plugin/client/ui";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, type PressableStateCallbackType, type StyleProp, Text, View, type ViewStyle } from "react-native";
import { useSurface } from "./surface.tsx";

type HoverState = PressableStateCallbackType & { hovered?: boolean };

/** Paseo's small toolbar button: an extra-muted glyph in a hitbox, with its label as a tooltip on hover. */
export function ToolbarButton({
  label,
  icon,
  tooltip,
  tooltipSide = "bottom",
  busy = false,
  disabled = false,
  selected = false,
  onPress,
  style,
}: {
  label: string;
  icon: string;
  tooltip?: ReactNode;
  tooltipSide?: TooltipSide;
  busy?: boolean;
  disabled?: boolean;
  selected?: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, compact } = useSurface();
  const hover = useHoverTooltip();
  const frame = compact ? 32 : 20;
  const glyph = compact ? 18 : 14;
  const inactive = disabled || busy;
  const buttonStyle = ({ hovered, pressed }: HoverState) => [
    { width: frame, height: frame, borderRadius: 6, alignItems: "center" as const, justifyContent: "center" as const, flexShrink: 0 },
    (hovered || pressed || selected) && !inactive ? { backgroundColor: colors.interactionHighlight } : null,
    inactive ? { opacity: 0.5 } : null,
    style,
  ];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, selected }}
      disabled={inactive}
      onPress={onPress}
      onHoverIn={hover.show}
      onHoverOut={hover.hide}
      style={buttonStyle}
    >
      {busy ? (
        <ActivityIndicator size={glyph} color={colors.foregroundExtraMuted} />
      ) : (
        <Icon name={icon} size={glyph} color={colors.foregroundExtraMuted} />
      )}
      {hover.shown ? <TooltipBubble side={tooltipSide}>{tooltip ?? <TooltipText text={label} />}</TooltipBubble> : null}
    </Pressable>
  );
}

/** The sheet header's close button: an X that darkens while pressed. */
export function CloseButton({ onPress }: { onPress: () => void }) {
  const { colors } = useSurface();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onPress} style={{ padding: 8, borderRadius: 8 }}>
      {({ pressed }) => <Icon name="X" size={16} color={pressed ? colors.foreground : colors.foregroundMuted} />}
    </Pressable>
  );
}

export type TooltipSide = "top" | "bottom";

/** Shows a tooltip 300 ms into a hover, like Paseo's desktop tooltips. Touch screens never hover. */
export function useHoverTooltip() {
  const { native } = useSurface();
  const [shown, setShown] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback(() => {
    if (native) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setShown(true), 300);
  }, [native]);
  const hide = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setShown(false);
  }, []);
  useEffect(() => hide, [hide]);
  return { shown, show, hide };
}

/** A tooltip centred on its trigger, 8 points off the given side. */
export function TooltipBubble({ side, children }: { side: TooltipSide; children: ReactNode }) {
  const { colors } = useSurface();
  return (
    <View
      pointerEvents="none"
      style={[
        { position: "absolute", left: -150, right: -150, alignItems: "center", zIndex: 1000 },
        side === "bottom" ? { top: "100%", marginTop: 8 } : { bottom: "100%", marginBottom: 8 },
      ]}
    >
      <View
        style={{
          paddingVertical: 4,
          paddingHorizontal: 8,
          borderRadius: 12,
          backgroundColor: colors.popover,
          borderWidth: 1,
          borderColor: colors.border,
          shadowColor: "rgba(0, 0, 0, 0.20)",
          shadowOffset: { width: 0, height: 4 },
          shadowRadius: 8,
        }}
      >
        {children}
      </View>
    </View>
  );
}

export function TooltipText({ text }: { text: string }) {
  const { colors } = useSurface();
  return <Text style={{ color: colors.foreground, fontSize: 12 }}>{text}</Text>;
}

/** Paseo's segmented control at its default size: the selected segment sits on a pill. */
export function SegmentedControl<Value extends string>({
  options,
  value,
  onValueChange,
}: {
  options: readonly { label: string; value: Value }[];
  value: Value;
  onValueChange: (value: Value) => void;
}) {
  const { colors, compact } = useSurface();
  const height = compact ? 44 : 32;
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: "row", alignItems: "center", gap: 4, minHeight: height }}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => onValueChange(option.value)}
            style={({ hovered, pressed }: HoverState) => ({
              minHeight: height - 4,
              paddingHorizontal: 12,
              borderRadius: 9999,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: selected || pressed ? colors.surface3 : hovered ? colors.surface2 : "transparent",
            })}
          >
            <Text style={{ fontSize: 14, color: selected ? colors.foreground : colors.foregroundMuted }}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The source's catalog SVG, or a generic gauge when the source ships none. */
export function UsageSourceIcon({ svg, size }: { svg: string | null; size: number }) {
  const { colors } = useSurface();
  return <Icon {...(svg ? { icon: { svg } } : { name: "Gauge" })} size={size} color={colors.foregroundMuted} />;
}

/** A small muted pill, like Paseo's `StatusBadge` at size xs. */
export function Badge({ label }: { label: string }) {
  const { colors } = useSurface();
  return (
    <View style={{ paddingHorizontal: 6, paddingVertical: 1, borderRadius: 4, backgroundColor: colors.surface2 }}>
      <Text style={{ color: colors.foregroundMuted, fontSize: 11 }} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** A bordered text button, like Paseo's outline `Button`. */
export function OutlineButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useSurface();
  const buttonStyle = ({ hovered, pressed }: HoverState) => ({
    alignSelf: "flex-start" as const,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: hovered || pressed ? colors.surface2 : "transparent",
  });
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={buttonStyle}>
      <Text style={{ color: colors.foreground, fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

/** A card surface, like Paseo's settings card. It does not clip, so tooltips can leave it. */
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useSurface();
  return <View style={[{ backgroundColor: colors.surface1, borderRadius: 8, borderWidth: 1, borderColor: colors.border }, style]}>{children}</View>;
}
