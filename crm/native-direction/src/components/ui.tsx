import * as Haptics from "expo-haptics";
import { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View, ViewStyle } from "react-native";
import { colors, radius } from "../lib/theme";

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Button({ label, onPress, kind = "primary", busy, disabled }: { label: string; onPress: () => void; kind?: "primary" | "ghost" | "danger"; busy?: boolean; disabled?: boolean }) {
  const bg = kind === "primary" ? colors.blue : kind === "danger" ? colors.badBg : "transparent";
  const fg = kind === "primary" ? "#fff" : kind === "danger" ? colors.bad : colors.blue;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={busy || disabled}
      onPress={() => { void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onPress(); }}
      style={({ pressed }) => [s.btn, { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.8 : 1, borderColor: kind === "ghost" ? colors.blue : "transparent", borderWidth: kind === "ghost" ? 1.5 : 0 }]}
    >
      {busy ? <ActivityIndicator color={fg} /> : <Text style={[s.btnText, { color: fg }]}>{label}</Text>}
    </Pressable>
  );
}

export function Pill({ text, tone = "info" }: { text: string; tone?: "info" | "ok" | "warn" | "bad" }) {
  const map = { info: [colors.bg, colors.mute], ok: [colors.okBg, colors.ok], warn: [colors.warnBg, colors.warn], bad: [colors.badBg, colors.bad] } as const;
  return <View style={[s.pill, { backgroundColor: map[tone][0] }]}><Text style={{ color: map[tone][1], fontWeight: "700", fontSize: 12 }}>{text}</Text></View>;
}

export function Empty({ title, hint }: { title: string; hint?: string }) {
  return (
    <View style={{ alignItems: "center", padding: 32, gap: 6 }}>
      <Text style={{ fontSize: 17, fontWeight: "800", color: colors.text, textAlign: "center" }}>{title}</Text>
      {hint ? <Text style={{ color: colors.mute, textAlign: "center" }}>{hint}</Text> : null}
    </View>
  );
}

export function ErrorBox({ text }: { text: string | null }) {
  if (!text) return null;
  return <View style={{ backgroundColor: colors.badBg, padding: 12, borderRadius: 12 }}><Text style={{ color: colors.bad, fontWeight: "600" }}>{text}</Text></View>;
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.card, padding: 16, gap: 8, borderWidth: 1, borderColor: colors.line },
  btn: { height: 52, borderRadius: radius.button, alignItems: "center", justifyContent: "center", paddingHorizontal: 18 },
  btnText: { fontSize: 16, fontWeight: "800" },
  pill: { alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
});
