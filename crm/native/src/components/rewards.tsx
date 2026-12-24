import { useEffect, useRef } from "react";
import { Animated, Easing, Text, View } from "react-native";
import { colors } from "../lib/theme";
import { Card } from "./ui";

/** Paliers de récompense par nombre de ménages réalisés. Pas de plafond : la barre repart sur le palier suivant. */
export const WEEK_TIERS = [3, 6, 10];
export const MONTH_TIERS = [10, 20, 30];

function tierState(count: number, tiers: number[]) {
  const next = tiers.find((t) => count < t);
  const reached = tiers.filter((t) => count >= t).length;
  if (next == null) return { reached, next: null as number | null, pct: 1, label: `${count} ménages : tous les paliers atteints` };
  const prev = [...tiers].reverse().find((t) => count >= t) ?? 0;
  return { reached, next, pct: (count - prev) / (next - prev), label: `${count} ménage${count > 1 ? "s" : ""} · encore ${next - count} pour le palier ${next}` };
}

function Bar({ pct }: { pct: number }) {
  const w = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(w, { toValue: pct, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [pct, w]);
  return (
    <View style={{ height: 12, borderRadius: 6, backgroundColor: colors.line, overflow: "hidden" }}>
      <Animated.View style={{ height: 12, borderRadius: 6, backgroundColor: colors.blue, width: w.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }) }} />
    </View>
  );
}

function Block({ title, count, tiers }: { title: string; count: number; tiers: number[] }) {
  const st = tierState(count, tiers);
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
        <Text style={{ fontWeight: "800", color: colors.navy, fontSize: 16 }}>{title}</Text>
        <Text style={{ color: colors.mute, fontWeight: "700" }}>{"★".repeat(st.reached)}{"☆".repeat(tiers.length - st.reached)}</Text>
      </View>
      <Bar pct={st.pct} />
      <Text style={{ color: colors.mute }}>{st.label}</Text>
    </View>
  );
}

export function Rewards({ week, month }: { week: number; month: number }) {
  return (
    <Card style={{ gap: 16 }}>
      <Text style={{ fontSize: 17, fontWeight: "900", color: colors.navy }}>Mes récompenses</Text>
      <Block title="Cette semaine" count={week} tiers={WEEK_TIERS} />
      <Block title="Ce mois-ci" count={month} tiers={MONTH_TIERS} />
    </Card>
  );
}
