import { useEffect } from "react";
import { View } from "react-native";
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import Svg, { Circle, Defs, LinearGradient, Stop } from "react-native-svg";

const Cercle = Animated.createAnimatedComponent(Circle);
export type Anneau = { part: number; de: string; a: string };
function Un({ r, ep, part, n, id, t }: { r: number; ep: number; part: number; n: number; id: string; t: number }) {
  const calme = useReducedMotion(), v = useSharedValue(calme ? part : 0), tour = 2 * Math.PI * r;
  useEffect(() => { v.value = calme ? part : withDelay(250 + n * 160, withTiming(part, { duration: 1300, easing: Easing.out(Easing.cubic) })); }, [part]); // eslint-disable-line react-hooks/exhaustive-deps
  const p = useAnimatedProps(() => ({ strokeDashoffset: tour * (1 - Math.min(1, v.value)), opacity: v.value > 0.001 ? 1 : 0 }));
  return <><Circle cx={t / 2} cy={t / 2} r={r} fill="none" stroke={`url(#${id})`} strokeOpacity={0.16} strokeWidth={ep} /><Cercle animatedProps={p} cx={t / 2} cy={t / 2} r={r} fill="none" stroke={`url(#${id})`} strokeWidth={ep} strokeLinecap="round" strokeDasharray={`${tour} ${tour}`} transform={`rotate(-90 ${t / 2} ${t / 2})`} /></>;
}
/** Anneaux à fermer : le mois, l'argent rentré, la semaine. */
export function Anneaux({ l, t = 132, ep = 15 }: { l: Anneau[]; t?: number; ep?: number }) {
  return (
    <View accessible={false} style={{ width: t, height: t }}><Svg width={t} height={t}>
      <Defs>{l.map((x, i) => <LinearGradient key={i} id={`an${i}`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={x.de} /><Stop offset="1" stopColor={x.a} /></LinearGradient>)}</Defs>
      {l.map((x, i) => <Un key={i} n={i} id={`an${i}`} t={t} ep={ep} part={Math.max(0, Math.min(1, x.part))} r={t / 2 - ep / 2 - i * (ep + 4)} />)}
    </Svg></View>
  );
}
