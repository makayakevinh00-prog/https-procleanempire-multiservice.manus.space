import { useEffect } from "react";
import { View } from "react-native";
import Animated, { useAnimatedProps, useReducedMotion, useSharedValue, withDelay, withSpring } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { Appui, C, T, vibre } from "./kit";

const Trace = Animated.createAnimatedComponent(Path);
const TEINTES = { bleu: ["#8fc0ff", "#1d6fe0", "#3f86f0", "#0a4cb0", "#dbe9ff"], clair: ["#ffffff", "#8fa9d6", "#b9c9e6", "#52709f", "#f4f8ff"], rouge: ["#ff9a8f", "#d92d20", "#e5564a", "#98190f", "#ffe0dc"] } as const;
export type Colonne = { nom: string; haut?: string; v: number; rouge?: boolean; lu: string };

/** Une colonne en relief : devant, côté, dessus. Elle pousse avec un ressort. */
function Bloc({ v, max, h, l, i, on, teinte }: { v: number; max: number; h: number; l: number; i: number; on: boolean; teinte: keyof typeof TEINTES }) {
  const calme = useReducedMotion(), but = v > 0 ? 10 + (v / max) * (h - 34) : 5, x = useSharedValue(calme ? but : 3), d = l * 0.34, e = l * 0.24, id = `${teinte}${on ? 1 : 0}`;
  useEffect(() => { x.value = calme ? but : withDelay(i * 55, withSpring(but, { damping: 13, stiffness: 110 })); }, [but]); // eslint-disable-line react-hooks/exhaustive-deps
  const a = useAnimatedProps(() => { const y = h - x.value; return { d: `M0 ${h}L${l} ${h}L${l} ${y}L0 ${y}Z` }; });
  const b = useAnimatedProps(() => { const y = h - x.value; return { d: `M${l} ${h}L${l + d} ${h - e}L${l + d} ${y - e}L${l} ${y}Z` }; });
  const c = useAnimatedProps(() => { const y = h - x.value; return { d: `M0 ${y}L${l} ${y}L${l + d} ${y - e}L${d} ${y - e}Z` }; });
  const t = TEINTES[teinte];
  return <Svg width={l + d} height={h}><Defs><LinearGradient id={`f${id}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={t[0]} /><Stop offset="1" stopColor={t[1]} /></LinearGradient><LinearGradient id={`k${id}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={t[2]} /><Stop offset="1" stopColor={t[3]} /></LinearGradient></Defs>
    <Trace animatedProps={b} fill={`url(#k${id})`} /><Trace animatedProps={a} fill={`url(#f${id})`} /><Trace animatedProps={c} fill={t[4]} /></Svg>;
}
/** Rangée de colonnes en relief, à toucher : le choix s'éclaire, le reste s'efface un peu. */
export function Tours({ l, choisi, onChoix, largeur, h = 120, neutre }: { l: Colonne[]; choisi: number | null; onChoix: (i: number) => void; largeur: number; h?: number; neutre?: boolean }) {
  const max = Math.max(...l.map((x) => x.v), 1), un = largeur / l.length, bloc = Math.min(34, un * 0.5);
  return (
    <View style={{ flexDirection: "row", width: largeur }}>
      {l.map((x, i) => { const on = choisi === i; return (
        <View key={x.nom + i} style={{ width: un }}><Appui role="tab" nom={x.lu} actif={on} force={0.93} onPress={() => { vibre.cran(); onChoix(i); }} style={{ alignItems: "center", opacity: choisi != null && !on ? 0.62 : 1 }}>
          <View style={{ height: h, justifyContent: "flex-end", paddingLeft: bloc * 0.17 }}><Bloc v={x.v} max={max} h={h} l={bloc} i={i} on={on} teinte={x.rouge ? "rouge" : on || neutre ? "bleu" : "clair"} /></View>
          <View style={{ marginTop: 8, minHeight: 44, minWidth: 44, borderRadius: 16, paddingHorizontal: 6, alignItems: "center", justifyContent: "center", backgroundColor: on ? "#fff" : "transparent" }}>
            {x.haut ? <T s={11} w={600} c={on ? C.gris : C.pale} maxFontSizeMultiplier={1}>{x.haut}</T> : null}<T s={x.haut ? 16 : 12} w={700} c={on ? C.encre : "#fff"} maxFontSizeMultiplier={1}>{x.nom}</T>
          </View>
        </Appui></View>); })}
    </View>
  );
}
