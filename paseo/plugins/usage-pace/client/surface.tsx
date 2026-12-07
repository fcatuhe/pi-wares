import type { PluginHostProps } from "@getpaseo/plugin/client";
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { type UsagePalette, usagePalette } from "./palette.ts";

/** What every usage view needs from the surface it renders in. */
export interface UsageSurface {
  colors: UsagePalette;
  host: PluginHostProps["host"];
  compact: boolean;
  /** iOS or Android, where nothing hovers. */
  native: boolean;
}

const UsageSurfaceContext = createContext<UsageSurface | null>(null);

/** The surface of a contributed component, from the props Paseo gives it. */
export function useHostSurface({ theme, host, layout }: PluginHostProps): UsageSurface {
  return useMemo(
    () => ({ colors: usagePalette(theme), host, compact: layout.compact, native: layout.platform !== "web" }),
    [host, layout.compact, layout.platform, theme],
  );
}

/** Provide it again inside every sheet a view opens, since sheets render outside the caller's tree. */
export function UsageSurfaceProvider({ value, children }: { value: UsageSurface; children: ReactNode }) {
  return <UsageSurfaceContext.Provider value={value}>{children}</UsageSurfaceContext.Provider>;
}

export function useSurface(): UsageSurface {
  const surface = useContext(UsageSurfaceContext);
  if (!surface) throw new Error("Usage views must render inside UsageSurfaceProvider.");
  return surface;
}

/** The current time as a render input, updated every minute while enabled. */
export function useRelativeTimeTick({ enabled }: { enabled: boolean }): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!enabled) return undefined;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, [enabled]);
  return now;
}
