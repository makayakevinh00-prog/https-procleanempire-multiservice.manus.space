import { useEffect, useState, type ComponentType } from "react";
import { Modal, Platform, Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { interpolate, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { trouve } from "../ecrans/routes";
import { va } from "../pont/ecran";
import { Appui, C, Icone, ombre, RESSORT, T, Verre, vibre } from "./kit";

export type Rubrique = { key: string; label: string; tabs: { href: string; label: string }[] };
const ICONE: Record<string, string> = { accueil: "Home", espace: "Home", clients: "Users", terrain: "ClipboardList", argent: "Receipt", croissance: "TrendingUp", messages: "MessageCircle" };
const COURT: Record<string, string> = { accueil: "Accueil", espace: "Accueil", clients: "Clients", terrain: "Terrain", argent: "Argent" };

/** Haut de l'écran : deux pastilles de verre (chercher, à faire), posées sur la page. */
export function Dessus({ sombre, titre, aFaire, demo }: { sombre: boolean; titre?: string; aFaire: number; demo?: boolean }) {
  const safe = useSafeAreaInsets(), c = sombre ? "#fff" : C.encre;
  const rond = (nom: string, icone: string, href: string, n = 0) => <Appui nom={n ? `${nom}, ${n}` : nom} onPress={() => va(href)} force={0.9}><Verre sombre={sombre} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: sombre ? "rgba(13,32,74,0.62)" : "rgba(255,255,255,0.8)", alignItems: "center", justifyContent: "center" }}><Icone nom={icone} c={c} t={20} /></Verre>{n > 0 && <View style={{ position: "absolute", top: -3, right: -5, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: "#ef4444", alignItems: "center", justifyContent: "center" }}><T s={11} w={700} c="#fff">{n > 99 ? "99+" : n}</T></View>}</Appui>;
  return <View style={[{ paddingTop: safe.top + 8, paddingHorizontal: 18, paddingBottom: 8, flexDirection: "row", alignItems: "center", gap: 10, zIndex: 20 }, sombre ? { position: "absolute", top: 0, left: 0, right: 0 } : null]}><View style={{ flex: 1 }}>{(titre || !demo) && <T s={17} w={700} c={c} numberOfLines={1}>{titre ?? ""}</T>}{demo && <T s={12} w={600} c={c} numberOfLines={1}>Démonstration, données inventées</T>}</View>{rond("Rechercher", "Search", "/recherche")}{rond("Actions à faire", "Bell", "/actions", aFaire)}</View>;
}

/** Résultat d'une action : une bulle qui descend, se lit, puis s'en va. Une erreur reste plus longtemps. */
export function Avis({ query }: { query?: Record<string, string> }) {
  const safe = useSafeAreaInsets(), erreur = query?.error, texte = erreur ?? query?.ok, y = useSharedValue(-160), cle = JSON.stringify(query ?? {});
  useEffect(() => { if (!texte) { y.value = -160; return; } if (!erreur) vibre.bravo(); y.value = withSequence(withSpring(0, RESSORT), withDelay(erreur ? 7000 : 2800, withTiming(-160, { duration: 260 }))); }, [cle]); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  if (!texte) return null;
  return <Animated.View pointerEvents="none" accessibilityLiveRegion="polite" style={[{ position: "absolute", top: safe.top + 8, left: 18, right: 18, zIndex: 40, borderRadius: 24, backgroundColor: "#fff", padding: 15, flexDirection: "row", alignItems: "center", gap: 11 }, ombre, { shadowOpacity: 0.28 }, st]}><Icone nom={erreur ? "X" : "CheckCircle2"} c={erreur ? C.rouge : C.vert} t={22} /><T s={15} w={600} style={{ flex: 1, lineHeight: 20 }}>{texte}</T></Animated.View>;
}

/** Barre flottante en verre : la bulle glisse sous l'onglet choisi. */
export function Barre({ rubriques, courante, compte, sortir, profil }: { rubriques: Rubrique[]; courante: string | null; compte: Record<string, number>; sortir: () => void; profil: { href: string; label: string }[] }) {
  const safe = useSafeAreaInsets(), { width } = useWindowDimensions(), [menu, setMenu] = useState(false);
  const l = rubriques.filter((r) => COURT[r.key]), larg = Math.min(width - 28, 420), un = (larg - 12) / (l.length + 1), ou = Math.max(-1, l.findIndex((r) => r.key === courante)), x = useSharedValue(ou);
  useEffect(() => { x.value = withSpring(ou, RESSORT); }, [ou]); // eslint-disable-line react-hooks/exhaustive-deps
  const bulle = useAnimatedStyle(() => ({ transform: [{ translateX: Math.max(0, x.value) * un }], opacity: x.value < -0.5 ? 0 : 1 }));
  const onglet = (nom: string, icone: string, on: boolean, f: () => void) => <View key={nom} style={{ width: un }}><Appui role="tab" nom={nom} actif={on} force={0.88} onPress={f} style={{ height: 54, alignItems: "center", justifyContent: "center", gap: 3 }}><Icone nom={icone} c={on ? C.roi : "#556079"} e={on ? 2.3 : 1.8} t={23} /><T s={11} w={on ? 700 : 500} c={on ? C.roi : "#556079"} maxFontSizeMultiplier={1}>{nom}</T></Appui></View>;
  return (
    <>
      <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: Math.max(12, safe.bottom - 6), alignItems: "center", zIndex: 30 }}>
        <View style={[{ borderRadius: 34 }, ombre, { shadowOpacity: 0.18 }]}><Verre style={{ width: larg, height: 66, borderRadius: 34, padding: 5, flexDirection: "row" }}>
          <Animated.View style={[{ position: "absolute", left: 5, top: 5, width: un, height: 54, borderRadius: 28, backgroundColor: "rgba(0,74,173,0.11)" }, bulle]} />
          {l.map((r) => onglet(COURT[r.key]!, ICONE[r.key]!, r.key === courante, () => va(r.tabs[0]!.href)))}{onglet("Menu", "LayoutGrid", false, () => setMenu(true))}
        </Verre></View>
      </View>
      {menu && <Feuille ferme={() => setMenu(false)}>{(part) => <Menu rubriques={rubriques} compte={compte} profil={profil} va={(h) => part(() => va(h))} sortir={() => part(sortir)} />}</Feuille>}
    </>
  );
}
/** Feuille qui monte du bas, suit le doigt et se referme d'un glissement. */
export function Feuille({ ferme, children }: { ferme: () => void; children: (part: (f: () => void) => void) => React.ReactNode }) {
  const { height } = useWindowDimensions(), h = Math.min(height * 0.86, 760), y = useSharedValue(h), Racine: ComponentType<any> = Platform.OS === "web" ? View : GestureHandlerRootView;
  useEffect(() => { y.value = withSpring(0, { damping: 24, stiffness: 210 }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const part = (f?: () => void) => { y.value = withTiming(h, { duration: 190 }); setTimeout(() => { ferme(); if (f) setTimeout(f, 60); }, 180); };
  const geste = Gesture.Pan().onUpdate((e) => { y.value = Math.max(-10, e.translationY); }).onEnd((e) => { if (e.translationY > 110 || e.velocityY > 750) runOnJS(part)(); else y.value = withSpring(0, RESSORT); });
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] })), voile = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [0, h], [1, 0], "clamp") }));
  return (
    <Modal transparent visible animationType="none" statusBarTranslucent onRequestClose={() => part()}><Racine style={{ flex: 1, justifyContent: "flex-end" }}>
      <Animated.View style={[{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(8,15,34,0.45)" }, voile]}><Pressable accessibilityRole="button" accessibilityLabel="Fermer" onPress={() => part()} style={{ flex: 1 }} /></Animated.View>
      <Animated.View style={[{ maxHeight: h, backgroundColor: C.fond, borderTopLeftRadius: 34, borderTopRightRadius: 34, borderCurve: "continuous" }, st]}>
        <GestureDetector gesture={geste}><View style={{ height: 30, alignItems: "center", justifyContent: "center" }}><View style={{ width: 40, height: 5, borderRadius: 5, backgroundColor: "#c3ccdb" }} /></View></GestureDetector>
        {children((f) => part(f))}
      </Animated.View>
    </Racine></Modal>
  );
}
function Menu({ rubriques, compte, profil, va: ouvre, sortir }: { rubriques: Rubrique[]; compte: Record<string, number>; profil: { href: string; label: string }[]; va: (h: string) => void; sortir: () => void }) {
  const safe = useSafeAreaInsets(), COULEUR = [C.vif, "#7a3ff2", C.ambre, C.vert, "#e0457b", "#0891b2"];
  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 + safe.bottom, gap: 20 }} showsVerticalScrollIndicator={false}>
      {rubriques.map((r, k) => (
        <View key={r.key}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10, paddingHorizontal: 4 }}><View style={{ width: 30, height: 30, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: COULEUR[k % 6] }}><Icone nom={ICONE[r.key] ?? "LayoutGrid"} c="#fff" t={17} /></View><T s={17} w={700}>{r.label}</T></View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{r.tabs.map((t) => <Appui key={t.href} role="link" nom={trouve(t.href) ? t.label : `${t.label}, s'ouvre sur le site`} onPress={() => { vibre.cran(); ouvre(t.href); }} style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: "#fff", borderRadius: 16, paddingHorizontal: 15 }}><T s={15} w={500}>{t.label}</T>{(compte[t.href] ?? 0) > 0 && <View style={{ borderRadius: 10, backgroundColor: C.roi, paddingHorizontal: 7, paddingVertical: 2 }}><T s={11} w={700} c="#fff">{compte[t.href]}</T></View>}{!trouve(t.href) && <Icone nom="ExternalLink" t={13} c="#98a2b3" />}</Appui>)}</View>
        </View>
      ))}
      <View style={{ backgroundColor: "#fff", borderRadius: 20, overflow: "hidden" }}>{profil.map((p) => <Appui key={p.href} role="link" force={0.98} onPress={() => ouvre(p.href)} style={{ minHeight: 50, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: "#eef1f6" }}><T s={15}>{p.label}</T><Icone nom="ChevronRight" t={17} c="#98a2b3" /></Appui>)}<Appui force={0.98} onPress={sortir} style={{ minHeight: 50, paddingHorizontal: 16, justifyContent: "center" }}><T s={15} w={600} c={C.rouge}>Se déconnecter</T></Appui></View>
    </ScrollView>
  );
}
