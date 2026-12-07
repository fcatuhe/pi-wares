import type { PluginTheme } from "@getpaseo/plugin";
import type { UsageTone } from "../shared/usage.ts";
import type { PaceTone } from "./pace.ts";

export type UsagePalette = ReturnType<typeof usagePalette>;

// INFO: fc 11nov26 plugins get no surface3, surface4, extra-muted or popover colors, so we blend them with the weights that rebuild Paseo's built-in themes
export function usagePalette(theme: PluginTheme) {
  const { colors } = theme;
  const dark = isDark(colors.surface0);
  const surface3 = blend(colors.surface2, colors.foregroundMuted, dark ? 0.23 : 0.12) ?? colors.border;
  return {
    ...colors,
    dark,
    surface3,
    surface4: blend(colors.surface2, colors.foregroundMuted, dark ? 0.41 : 0.24) ?? colors.foregroundMuted,
    foregroundExtraMuted: blend(colors.foregroundMuted, colors.surface0, 0.35) ?? colors.foregroundMuted,
    popover: dark ? colors.surface2 : colors.surface0,
    sidebarHover: dark ? surface3 : colors.surface1,
    interactionHighlight: dark ? "rgba(255, 255, 255, 0.08)" : "rgba(0, 0, 0, 0.06)",
  };
}

export function toneColor(palette: UsagePalette, tone: UsageTone): string {
  switch (tone) {
    case "ok":
      return palette.statusSuccess;
    case "warning":
      return palette.statusWarning;
    case "danger":
      return palette.statusDanger;
    default:
      return palette.foregroundMuted;
  }
}

export function paceColor(palette: UsagePalette, tone: PaceTone): string {
  switch (tone) {
    case "success":
      return palette.statusSuccess;
    case "warning":
      return palette.statusWarning;
    case "danger":
      return palette.statusDanger;
  }
}

export function blend(from: string, to: string, weight: number): string | null {
  const a = rgb(from);
  const b = rgb(to);
  if (!a || !b) return null;
  return `#${a
    .map((channel, index) =>
      Math.round(channel + (b[index] - channel) * weight)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

function isDark(color: string): boolean {
  const channels = rgb(color);
  if (!channels) return true;
  const [r, g, b] = channels;
  return 0.299 * r + 0.587 * g + 0.114 * b < 128;
}

function rgb(color: string): [number, number, number] | null {
  const hex = /^#([0-9a-f]{6})$/i.exec(color.trim())?.[1];
  if (!hex) return null;
  return [0, 2, 4].map((at) => Number.parseInt(hex.slice(at, at + 2), 16)) as [number, number, number];
}
