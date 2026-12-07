import { Modal as PluginModal, SettingsSwitch } from "@getpaseo/plugin/client/ui";
import { type ReactNode, useCallback, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import type { UsageDisplayAs } from "../shared/preferences.ts";
import { UsageCard } from "./card.tsx";
import { Card, CloseButton, OutlineButton, SegmentedControl, ToolbarButton } from "./chrome.tsx";
import { type UsageDisplay, useUsageDisplay } from "./display.ts";
import { errorMessage, type UsageView } from "./model.ts";
import { useHostUsage, useUsageSetting } from "./queries.ts";
import { UsageSurfaceProvider, useSurface } from "./surface.tsx";

const DISPLAY_AS_OPTIONS: { label: string; value: UsageDisplayAs }[] = [
  { label: "Used", value: "used" },
  { label: "Remaining", value: "remaining" },
];

/**
 * Usage over the current screen: a dialog on wide layouts, a bottom sheet on compact ones. It
 * shows the host's reports with pins, and Refresh all and Settings in its title row.
 */
export function UsageModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const surface = useSurface();
  if (surface.compact) return <UsageSheet open={open} onClose={onClose} />;
  return (
    <Modal transparent visible={open} animationType="fade" onRequestClose={onClose}>
      <UsageSurfaceProvider value={surface}>
        <UsageDialog onClose={onClose} />
      </UsageSurfaceProvider>
    </Modal>
  );
}

// INFO: fc 11nov26 the plugin Modal takes no title-row actions, so wide layouts draw Paseo's AdaptiveModalSheet dialog themselves
function UsageDialog({ onClose }: { onClose: () => void }) {
  const { colors } = useSurface();
  const usage = useModalUsage();
  return (
    <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "center", alignItems: "center", padding: 24 }}>
      <Pressable accessibilityLabel="Dismiss" style={absoluteFill} onPress={onClose} />
      <View
        role="dialog"
        aria-modal
        style={{
          width: "100%",
          maxWidth: 640,
          maxHeight: "85%",
          flexShrink: 1,
          minHeight: 0,
          backgroundColor: colors.surface0,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: colors.surface2,
        }}
      >
        {usage.optionsOpen ? <Pressable accessibilityLabel="Close settings" style={[absoluteFill, { zIndex: 1 }]} onPress={usage.toggleOptions} /> : null}
        <View style={{ borderBottomWidth: 1, borderBottomColor: colors.surface2, zIndex: 2 }}>
          <View style={{ paddingHorizontal: 24, paddingVertical: 16, flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: "500", color: colors.foreground }} numberOfLines={1}>
              Usage
            </Text>
            <UsageControls usage={usage} />
            <CloseButton onPress={onClose} />
          </View>
        </View>
        <ScrollView style={{ flexShrink: 1, minHeight: 0 }} contentContainerStyle={{ padding: 24, gap: 16 }}>
          <UsageModalBody usage={usage} />
        </ScrollView>
      </View>
    </View>
  );
}

function UsageSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const surface = useSurface();
  const onOpenChange = useCallback((next: boolean) => (next ? undefined : onClose()), [onClose]);
  return (
    <PluginModal title="Usage" open={open} onOpenChange={onOpenChange}>
      <PluginModal.Content>
        <UsageSurfaceProvider value={surface}>
          <UsageSheetBody />
        </UsageSurfaceProvider>
      </PluginModal.Content>
    </PluginModal>
  );
}

function UsageSheetBody() {
  const usage = useModalUsage();
  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: "row", justifyContent: "flex-end", zIndex: 2 }}>
        <UsageControls usage={usage} />
      </View>
      <UsageModalBody usage={usage} />
    </View>
  );
}

type ModalUsage = ReturnType<typeof useModalUsage>;

function useModalUsage() {
  const { view, refresh, refreshFailed } = useHostUsage();
  const { display } = useUsageDisplay(view.kind === "ready" ? view.reports : []);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const toggleOptions = useCallback(() => setOptionsOpen((shown) => !shown), []);
  return { view, refresh, refreshFailed, display, optionsOpen, toggleOptions };
}

/** Refresh all and the Settings cog, whose options drop down under it. */
function UsageControls({ usage }: { usage: ModalUsage }) {
  const { view, refresh, display, optionsOpen, toggleOptions } = usage;
  const busy = view.kind === "loading" || (view.kind === "ready" && view.isRefreshing);
  return (
    <View style={{ flexShrink: 1, flexDirection: "row", alignItems: "center", gap: 8 }}>
      {view.kind === "off" ? null : <ToolbarButton label="Refresh all" icon="RotateCw" busy={busy} onPress={refresh} />}
      <View>
        <ToolbarButton label="Settings" icon="Settings" selected={optionsOpen} onPress={toggleOptions} />
        {optionsOpen ? (
          <OptionsMenu>
            <UsageOptions display={display} />
          </OptionsMenu>
        ) : null}
      </View>
    </View>
  );
}

/** Paseo's dropdown surface, 340 points wide, aligned to the end of its trigger. */
function OptionsMenu({ children }: { children: ReactNode }) {
  const { colors } = useSurface();
  return (
    <View
      style={{
        position: "absolute",
        top: "100%",
        right: 0,
        marginTop: 4,
        width: 340,
        zIndex: 10,
        backgroundColor: colors.surface1,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 8,
        overflow: "hidden",
        shadowColor: "rgba(0, 0, 0, 0.20)",
        shadowOffset: { width: 0, height: 4 },
        shadowRadius: 8,
        elevation: 8,
      }}
    >
      {children}
    </View>
  );
}

/** The shared usage preferences: whether the host checks usage, and how percentages read. */
function UsageOptions({ display }: { display: UsageDisplay }) {
  const { colors, host } = useSurface();
  const setting = useUsageSetting();
  return (
    <View>
      {setting.error ? <Text style={{ color: colors.statusDanger, fontSize: 12, padding: 16 }}>{errorMessage(setting.error)}</Text> : null}
      <SettingsSwitch
        label="Check usage"
        hint={`Applies to ${host.label} on every device`}
        disabled={!setting.ready}
        value={setting.enabled}
        onValueChange={setting.setEnabled}
      />
      <View
        style={{
          borderTopWidth: 1,
          borderTopColor: colors.border,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          padding: 16,
        }}
      >
        <Text style={{ color: colors.foreground, fontSize: 14 }}>Percentages</Text>
        <SegmentedControl options={DISPLAY_AS_OPTIONS} value={display.displayAs} onValueChange={display.setDisplayAs} />
      </View>
    </View>
  );
}

function UsageModalBody({ usage }: { usage: ModalUsage }) {
  const { colors } = useSurface();
  const { view, display, refresh, refreshFailed } = usage;
  return (
    <>
      {display.error ? <Text style={{ color: colors.statusDanger, fontSize: 12 }}>{display.error}</Text> : null}
      {refreshFailed ? <Text style={{ color: colors.statusDanger, fontSize: 12 }}>Unable to refresh usage</Text> : null}
      <UsageBody view={view} display={display} onRefresh={refresh} />
    </>
  );
}

/** What a host's usage view shows: its reports, or why there are none. */
function UsageBody({ view, display, onRefresh }: { view: UsageView; display: UsageDisplay; onRefresh: () => void }) {
  const { colors } = useSurface();
  const setting = useUsageSetting();
  if (view.kind === "off")
    return (
      <View style={{ gap: 12 }}>
        <UsageMessage text={view.message} />
        <OutlineButton label="Turn on" onPress={setting.turnOn} />
      </View>
    );
  if (view.kind === "loading") return <UsageMessage text="Loading usage..." />;
  if (view.kind === "error")
    return (
      <Card style={{ padding: 16, gap: 8, borderColor: colors.statusDanger }}>
        <Text style={{ color: colors.foreground, fontSize: 14, fontWeight: "500" }}>Unable to load usage</Text>
        <Text style={{ color: colors.foregroundMuted, fontSize: 12 }}>{view.message}</Text>
        <OutlineButton label="Try again" onPress={onRefresh} />
      </Card>
    );
  if (view.reports.length === 0) return <UsageMessage text="No usage data" />;
  return (
    <View style={{ gap: 12 }}>
      {view.reports.map((entry) => (
        <Card key={entry.id}>
          <UsageCard entry={entry} display={display} />
        </Card>
      ))}
    </View>
  );
}

function UsageMessage({ text }: { text: string }) {
  const { colors } = useSurface();
  return (
    <Card style={{ padding: 16, alignItems: "center" }}>
      <Text style={{ color: colors.foregroundMuted, fontSize: 14 }}>{text}</Text>
    </Card>
  );
}

const absoluteFill = { position: "absolute" as const, top: 0, right: 0, bottom: 0, left: 0 };
