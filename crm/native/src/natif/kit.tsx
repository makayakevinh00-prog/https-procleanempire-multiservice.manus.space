import { BlurView } from "expo-blur";
import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import * as Haptics from "expo-haptics";
import { useEffect, useState, type ReactNode } from "react";
import { Platform, Pressable, ScrollView, Text, View, type StyleProp, type TextProps, type ViewStyle } from "react-native";
import Animated, { Easing, runOnJS, useAnimatedReaction, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from "react-native-reanimated";
import Svg, { Circle, Defs, Line, LinearGradient, Path, Polygon, Polyline, RadialGradient, Rect, Stop } from "react-native-svg";
import { ICONS } from "../components/icons-data";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { readable } = require("site/lib/marque") as { readable: (hex: string) => string };

/** Le langage visuel de PCE Gestion : couleurs de la marque, grands arrondis, ressorts, verre et petites vibrations. */
export const C = { nuit: "#0b1428", marine: "#14213d", roi: "#004aad", vif: "#1d6fe0", ciel: "#5b9bff", pale: "#b9d4ff", fond: "#f2f5fb", carte: "#ffffff", encre: "#0f192e", gris: "#667085", doux: "#eaf0fa", vert: "#12a150", rouge: "#d92d20", ambre: "#f79009" };
export const RESSORT = { damping: 17, stiffness: 190, mass: 0.9 };
export const eur = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} €`;
const natif = Platform.OS !== "web";
export const vibre = { leger: () => { if (natif) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined); }, cran: () => { if (natif) void Haptics.selectionAsync().catch(() => undefined); }, bravo: () => { if (natif) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined); } };

const POLICE = { 400: "Inter_400Regular", 500: "Inter_500Medium", 600: "Inter_600SemiBold", 700: "Inter_700Bold", 800: "Inter_800ExtraBold" } as const;
/** Le texte suit la taille choisie dans les réglages de l'iPhone, jusqu'à une limite qui garde l'écran lisible. */
export function T({ s = 15, w = 400, c = C.encre, a, marque, style, ...p }: TextProps & { s?: number; w?: keyof typeof POLICE; c?: string; a?: "center" | "right"; marque?: boolean }) {
  return <Text maxFontSizeMultiplier={1.25} {...p} style={[{ fontFamily: marque ? "Cinzel_700Bold" : POLICE[w], fontSize: s, color: c, textAlign: a, letterSpacing: s >= 24 && !marque ? -s * 0.025 : 0, fontVariant: ["tabular-nums"] }, style]} />;
}
const FORMES: Record<string, any> = { path: Path, circle: Circle, rect: Rect, line: Line, polyline: Polyline, polygon: Polygon };
export function Icone({ nom, t = 22, c = C.encre, e = 2 }: { nom: string; t?: number; c?: string; e?: number }) {
  const l = (ICONS as unknown as Record<string, [string, Record<string, string>][]>)[nom] ?? [];
  return <Svg width={t} height={t} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={e} strokeLinecap="round" strokeLinejoin="round">{l.map(([f, p], i) => { const F = FORMES[f]; return F ? <F key={i} {...p} /> : null; })}</Svg>;
}

/** Tout ce qui se touche s'enfonce un peu, rebondit, et le doigt le sent. */
export function Appui({ onPress, children, style, nom, role = "button", actif, force = 0.96 }: { onPress?: () => void; children: ReactNode; style?: StyleProp<ViewStyle>; nom?: string; role?: "button" | "link" | "tab"; actif?: boolean; force?: number }) {
  const k = useSharedValue(1), st = useAnimatedStyle(() => ({ transform: [{ scale: k.value }] }));
  return (
    <Pressable accessibilityRole={role} accessibilityLabel={nom} accessibilityState={actif == null ? undefined : { selected: actif }} disabled={!onPress}
      onPressIn={() => { k.value = withSpring(force, { damping: 20, stiffness: 420 }); }} onPressOut={() => { k.value = withSpring(1, { damping: 11, stiffness: 260 }); }} onPress={() => { vibre.leger(); onPress?.(); }}>
      <Animated.View style={[style, st]}>{children}</Animated.View>
    </Pressable>
  );
}
/** Entrée en scène : chaque bloc monte en douceur, l'un après l'autre. Rien ne bouge si « Réduire les animations » est activé. */
export function Entre({ n = 0, children, style }: { n?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const calme = useReducedMotion(), v = useSharedValue(calme ? 1 : 0);
  useEffect(() => { if (!calme) v.value = withDelay(70 * n, withSpring(1, { damping: 18, stiffness: 120 })); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ opacity: Math.min(1, v.value * 1.4), transform: [{ translateY: (1 - v.value) * 34 }, { scale: 0.96 + 0.04 * v.value }] }));
  return <Animated.View style={[style, st]}>{children}</Animated.View>;
}
/** Un chiffre qui défile jusqu'à sa valeur. */
export function Compte({ v, f = eur, ...p }: { v: number; f?: (n: number) => string } & Parameters<typeof T>[0]) {
  const calme = useReducedMotion(), x = useSharedValue(calme ? v : 0), [n, setN] = useState(calme ? v : 0);
  useEffect(() => { x.value = calme ? v : withTiming(v, { duration: 620, easing: Easing.out(Easing.cubic) }); }, [v]); // eslint-disable-line react-hooks/exhaustive-deps
  useAnimatedReaction(() => x.value, (a, b) => { if (a !== b) runOnJS(setN)(a); });
  return <T {...p} accessibilityLabel={f(v)}>{f(n)}</T>;
}
/** Verre : « Liquid Glass » d'iOS 26 quand l'iPhone le propose, sinon un flou. */
export function Verre({ children, style, sombre }: { children?: ReactNode; style?: StyleProp<ViewStyle>; sombre?: boolean }) {
  if (natif && isLiquidGlassAvailable()) return <GlassView glassEffectStyle="regular" colorScheme={sombre ? "dark" : "light"} isInteractive style={style}>{children}</GlassView>;
  return <BlurView intensity={sombre ? 40 : 70} tint={sombre ? "dark" : "light"} style={[{ backgroundColor: sombre ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.72)" }, style, { overflow: "hidden", borderWidth: 1, borderColor: sombre ? "rgba(255,255,255,0.16)" : "rgba(255,255,255,0.9)" }]}>{children}</BlurView>;
}
const fonce = (h: string, k: number) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("");
/** Fond nuit de la marque, avec sa lueur. */
export function Nuit({ id, teinte }: { id: string; /** couleur de marque d'une conciergerie */ teinte?: string }) {
  const fin = teinte ? readable(teinte) : C.roi, milieu = teinte ? fonce(fin, 0.5) : "#0d2c66";
  return (
    <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}>
      <Svg width="100%" height="100%" preserveAspectRatio="none"><Defs>
        <LinearGradient id={`${id}a`} x1="0" y1="0" x2="0.7" y2="1"><Stop offset="0" stopColor={C.nuit} /><Stop offset="0.5" stopColor={milieu} /><Stop offset="1" stopColor={fin} /></LinearGradient>
        <RadialGradient id={`${id}b`} cx="0.72" cy="0.46" r="0.62"><Stop offset="0" stopColor={C.ciel} stopOpacity="0.5" /><Stop offset="1" stopColor={C.ciel} stopOpacity="0" /></RadialGradient>
      </Defs><Rect width="100%" height="100%" fill={`url(#${id}a)`} /><Rect width="100%" height="100%" fill={`url(#${id}b)`} /></Svg>
    </View>
  );
}
export const ombre = Platform.select({ default: { shadowColor: "#14213d", shadowOpacity: 0.08, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } }, android: { elevation: 3 } }) as ViewStyle;
export function Carte({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) { return <View style={[{ backgroundColor: C.carte, borderRadius: 26, padding: 18, borderCurve: "continuous" }, ombre, style]}>{children}</View>; }

const TEINTE = [["#5b9bff", "#004aad"], ["#9b7bff", "#5a2fd0"], ["#4fd1c5", "#0b7f8a"], ["#ffb76b", "#d9730d"], ["#ff8fb1", "#c42a63"], ["#6ee7a8", "#0f8f4a"]] as const;
const rangDe = (nom: string) => [...nom].reduce((a, x) => (a * 31 + x.charCodeAt(0)) % 997, 7) % TEINTE.length;
/** Pastille d'un client : ses initiales sur une couleur qui reste toujours la sienne. */
export function Pastille({ nom, t = 46 }: { nom: string; t?: number }) {
  const k = rangDe(nom), [a, b] = TEINTE[k]!, ini = nom.replace(/[^\p{L}\p{N} ]/gu, " ").trim().split(/\s+/).slice(0, 2).map((x) => x.charAt(0)).join("").toUpperCase() || "?";
  return <View style={{ width: t, height: t, borderRadius: t * 0.34, borderCurve: "continuous", overflow: "hidden", alignItems: "center", justifyContent: "center" }}><View style={{ position: "absolute", top: 0, left: 0 }}><Svg width={t} height={t}><Defs><LinearGradient id={`p${k}`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={a} /><Stop offset="1" stopColor={b} /></LinearGradient></Defs><Rect width={t} height={t} fill={`url(#p${k})`} /></Svg></View><T s={t * 0.36} w={700} c="#fff" maxFontSizeMultiplier={1}>{ini}</T></View>;
}
/** Choix courts posés sur une ligne qui défile. */
export function Puces({ l, choisi, onChoix, sombre }: { l: { k: string; t: string; n?: number }[]; choisi: string; onChoix: (k: string) => void; sombre?: boolean }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }} style={{ flexGrow: 0 }}>
      {l.map((x) => { const on = x.k === choisi, c = on ? (sombre ? C.encre : "#fff") : sombre ? "#fff" : C.encre; return (
        <Appui key={x.k} role="tab" nom={x.n == null ? x.t : `${x.t}, ${x.n}`} actif={on} onPress={() => { vibre.cran(); onChoix(x.k); }} style={{ minHeight: 44, borderRadius: 22, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: on ? (sombre ? "#fff" : C.roi) : sombre ? "rgba(255,255,255,0.13)" : "#fff" }}>
          <T s={14} w={600} c={c}>{x.t}</T>{x.n != null && <T s={13} w={500} c={c} style={{ opacity: 0.65 }}>{x.n}</T>}
        </Appui>); })}
    </ScrollView>
  );
}
/** Bouton large d'une feuille ou d'un écran. */
export function Bouton({ t, icone, onPress, genre = "plein" }: { t: string; icone?: string; onPress: () => void; genre?: "plein" | "doux" | "rouge" }) {
  const c = genre === "plein" ? "#fff" : genre === "rouge" ? C.rouge : C.roi;
  return <Appui nom={t} force={0.97} onPress={onPress} style={{ minHeight: 52, borderRadius: 20, borderCurve: "continuous", paddingHorizontal: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, backgroundColor: genre === "plein" ? C.roi : genre === "rouge" ? "#fdecea" : "#fff" }}>{icone ? <Icone nom={icone} c={c} t={19} /> : null}<T s={16} w={600} c={c}>{t}</T></Appui>;
}
/** Petit rond d'action (appeler, écrire, itinéraire). */
export function Rond({ nom, icone, onPress, c = C.roi, fond = C.doux }: { nom: string; icone: string; onPress: () => void; c?: string; fond?: string }) {
  return <Appui nom={nom} force={0.88} onPress={onPress} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: fond, alignItems: "center", justifyContent: "center" }}><Icone nom={icone} c={c} t={19} /></Appui>;
}
