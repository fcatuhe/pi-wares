import { Text, View } from "react-native";
import type { UsageBalance } from "../shared/usage.ts";
import { formatAmount, formatResetLabel, formatResetTime } from "./format.ts";
import { UsageMeter } from "./meter.tsx";
import { UsageResetLine } from "./reset-line.tsx";
import { useRelativeTimeTick, useSurface } from "./surface.tsx";

interface ResolvedBalance {
  amountText: string;
  usedPct: number | null;
}

function resolveBalance(balance: UsageBalance, locale?: string): ResolvedBalance {
  const { used, remaining, limit, unit } = balance;
  const format = (value: number) => formatAmount(value, unit, locale);
  if (limit != null && limit > 0) {
    const usedAmount = used ?? (remaining != null ? limit - remaining : null);
    const usedPct = usedAmount != null ? (usedAmount / limit) * 100 : null;
    const usedText = usedAmount != null ? format(usedAmount) : "—";
    return { amountText: `${usedText} / ${format(limit)}`, usedPct };
  }
  if (remaining != null) return { amountText: `${format(remaining)} left`, usedPct: null };
  if (used != null) return { amountText: format(used), usedPct: null };
  return { amountText: "—", usedPct: null };
}

export function UsageBalanceBar({ balance, retained = false }: { balance: UsageBalance; retained?: boolean }) {
  const { colors } = useSurface();
  const now = useRelativeTimeTick({ enabled: balance.resetsAt != null });
  const { amountText, usedPct } = resolveBalance(balance);
  const text = { flexShrink: 1, color: colors.foreground, fontSize: 12 };

  return (
    <View style={{ gap: 3 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <Text style={{ ...text, fontWeight: "500" }} numberOfLines={1}>
          {balance.label}
        </Text>
        <Text style={text} numberOfLines={1} ellipsizeMode="tail">
          {amountText}
        </Text>
      </View>
      {usedPct != null ? <UsageMeter percent={usedPct} tone={balance.tone ?? "default"} /> : null}
      <UsageResetLine countdown={formatResetLabel(balance.resetsAt, retained, now)} exactTime={formatResetTime(balance.resetsAt, now)} />
    </View>
  );
}
