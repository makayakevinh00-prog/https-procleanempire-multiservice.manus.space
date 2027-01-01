import { useEffect } from "react";
import { Platform, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { Easing, runOnJS, SensorType, useAnimatedProps, useAnimatedSensor, useDerivedValue, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Defs, Ellipse, LinearGradient, Path, RadialGradient, Stop } from "react-native-svg";
import { C, vibre } from "./kit";

const Trace = Animated.createAnimatedComponent(Path);
const LARGE = 15, PROFOND = 30, PAS = 25, HAUT = 176, BASE = 232, VUE = 330;

/** Un point de l'espace (x, hauteur, z) posé sur l'écran : rotation autour de l'immeuble, vue légèrement plongeante, perspective. */
function point(x: number, y: number, z: number, tour: number, incline: number) {
  "worklet";
  const c = Math.cos(tour), s = Math.sin(tour), X = x * c + z * s, Z = -x * s + z * c, ci = Math.cos(incline), si = Math.sin(incline);
  const k = 760 / (760 - (y * si + Z * ci));
  return `${(VUE / 2 + X * k).toFixed(1)} ${(BASE - (y * ci - Z * si) * k).toFixed(1)}`;
}
/** Une tour = un mois. Trois faces visibles : devant, côté, dessus. */
function Tour({ i, n, part, choisi, tour, incline, pousse }: { i: number; n: number; part: number; choisi: SharedValue<number>; tour: SharedValue<number>; incline: SharedValue<number>; pousse: SharedValue<number> }) {
  const on = useDerivedValue(() => withSpring(choisi.value === i ? 1 : 0, { damping: 14, stiffness: 180 })), x0 = (i - (n - 1) / 2) * PAS;
  const faces = useDerivedValue(() => {
    const monte = Math.min(1.06, Math.max(0, pousse.value * (1 + n * 0.09) - i * 0.09)), h = Math.max(4, part * HAUT) * monte + on.value * 8, w = LARGE / 2 + on.value * 1.6, d = PROFOND / 2 + on.value * 1.6, t = tour.value, v = incline.value;
    const p = (x: number, y: number, z: number) => point(x0 + x, y, z, t, v);
    return { a: `M${p(-w, 0, d)}L${p(w, 0, d)}L${p(w, h, d)}L${p(-w, h, d)}Z`, b: `M${p(w, 0, d)}L${p(w, 0, -d)}L${p(w, h, -d)}L${p(w, h, d)}Z`, c: `M${p(-w, h, d)}L${p(w, h, d)}L${p(w, h, -d)}L${p(-w, h, -d)}Z` };
  });
  const a = useAnimatedProps(() => ({ d: faces.value.a })), b = useAnimatedProps(() => ({ d: faces.value.b })), c = useAnimatedProps(() => ({ d: faces.value.c }));
  const a2 = useAnimatedProps(() => ({ d: faces.value.a, opacity: on.value })), b2 = useAnimatedProps(() => ({ d: faces.value.b, opacity: on.value })), c2 = useAnimatedProps(() => ({ d: faces.value.c, opacity: on.value }));
  return <><Trace animatedProps={b} fill="url(#cote)" /><Trace animatedProps={a} fill="url(#face)" /><Trace animatedProps={c} fill="#f4f8ff" /><Trace animatedProps={b2} fill="url(#cote2)" /><Trace animatedProps={a2} fill="url(#face2)" /><Trace animatedProps={c2} fill="#dbe9ff" /></>;
}
/**
 * L'immeuble du logo, construit avec les vrais chiffres : douze mois, douze tours. Il monte à l'ouverture, respire, suit l'inclinaison du téléphone,
 * et tourne quand le doigt passe d'un mois à l'autre.
 */
export function Immeuble({ valeurs, choisi, onChoix, largeur, noms }: { valeurs: number[]; choisi: number; onChoix: (i: number) => void; largeur: number; noms: string[] }) {
  const n = valeurs.length, max = Math.max(...valeurs, 1), calme = useReducedMotion(), web = Platform.OS === "web";
  const sel = useSharedValue(choisi), pousse = useSharedValue(calme ? 1 : 0), souffle = useSharedValue(0), doigt = useSharedValue(0);
  const capteur = useAnimatedSensor(SensorType.ROTATION, { interval: 32 });
  useEffect(() => {
    if (calme) return;
    pousse.value = withDelay(220, withTiming(1, { duration: 1500, easing: Easing.out(Easing.back(1.1)) }));
    souffle.value = withRepeat(withSequence(withTiming(1, { duration: 4200, easing: Easing.inOut(Easing.sin) }), withTiming(-1, { duration: 4200, easing: Easing.inOut(Easing.sin) })), -1, true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { sel.value = choisi; }, [choisi]); // eslint-disable-line react-hooks/exhaustive-deps
  const penche = useDerivedValue(() => (calme || web ? 0 : withTiming(Math.max(-0.22, Math.min(0.22, capteur.sensor.value.roll * 0.45)), { duration: 120 })));
  // L'angle reste toujours du même côté : les tours se dessinent ainsi dans le bon ordre, de la plus loin à la plus proche.
  const tour = useDerivedValue(() => withSpring(-0.95 + (sel.value / Math.max(1, n - 1)) * 0.55, { damping: 20, stiffness: 70 }));
  const leve = useDerivedValue(() => withTiming(doigt.value, { duration: 260 }));
  const angle = useDerivedValue(() => Math.max(-1.2, Math.min(-0.12, tour.value + souffle.value * 0.07 + penche.value)));
  const incline = useDerivedValue(() => 0.3 + souffle.value * 0.02 + leve.value * 0.07);
  const va = (i: number) => { vibre.cran(); onChoix(i); };
  const pose = (x: number) => { "worklet"; const i = Math.max(0, Math.min(n - 1, Math.round(((x - 26) / (largeur - 52)) * (n - 1)))); if (i !== sel.value) { sel.value = i; runOnJS(va)(i); } };
  const geste = Gesture.Race(
    Gesture.Pan().activeOffsetX([-7, 7]).failOffsetY([-14, 14]).onStart((e) => { doigt.value = 1; pose(e.x); }).onUpdate((e) => pose(e.x)).onFinalize(() => { doigt.value = 0; }),
    Gesture.Tap().onEnd((e) => pose(e.x))
  );
  const bouge = (d: number) => va(Math.max(0, Math.min(n - 1, choisi + d)));
  return (
    <GestureDetector gesture={geste}>
      <View accessible accessibilityRole="adjustable" accessibilityLabel="Chiffre d'affaires des douze derniers mois" accessibilityValue={{ text: `${noms[choisi]} : ${Math.round(valeurs[choisi]!)} euros` }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]} onAccessibilityAction={(e) => bouge(e.nativeEvent.actionName === "increment" ? 1 : -1)} style={{ width: largeur, height: largeur * 0.9 }}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${VUE} ${VUE * 0.9}`}>
          <Defs>
            <LinearGradient id="face" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#ffffff" /><Stop offset="1" stopColor="#8fa9d6" /></LinearGradient>
            <LinearGradient id="cote" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#b9c9e6" /><Stop offset="1" stopColor="#52709f" /></LinearGradient>
            <LinearGradient id="face2" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#7fb2ff" /><Stop offset="1" stopColor="#1d6fe0" /></LinearGradient>
            <LinearGradient id="cote2" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#3f86f0" /><Stop offset="1" stopColor="#0a4cb0" /></LinearGradient>
            <RadialGradient id="sol" cx="0.5" cy="0.5" r="0.5"><Stop offset="0" stopColor={C.nuit} stopOpacity="0.75" /><Stop offset="1" stopColor={C.nuit} stopOpacity="0" /></RadialGradient>
          </Defs>
          <Ellipse cx={VUE / 2} cy={BASE + 6} rx={172} ry={58} fill="url(#sol)" />
          {valeurs.map((v, i) => <Tour key={i} i={i} n={n} part={v / max} choisi={sel} tour={angle} incline={incline} pousse={pousse} />)}
        </Svg>
      </View>
    </GestureDetector>
  );
}
