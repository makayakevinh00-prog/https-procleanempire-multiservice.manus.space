import { router as nav, useIsFocused } from "expo-router";
import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Animated, KeyboardAvoidingView, Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HorsLigne } from "../pont/agent";
import { BarreCtx, composant, DefileCtx, PoseCtx, suite } from "../pont/dom";
import { EcranCtx, setCourant, va, type Ecran } from "../pont/ecran";
import { Redirige } from "../pont/next-navigation";
import { trouve } from "./routes";

/**
 * Affiche une page du site comme un écran natif : même adresse, mêmes données, mêmes textes.
 * La page est recalculée quand le site ferait « refresh » (retour à l'écran, action réussie, nouvelles demandes).
 */
export function Page({ path, query }: { path: string; query: Record<string, string> }) {
  const safe = useSafeAreaInsets(), visible = useIsFocused(), route = useMemo(() => trouve(path), [path]);
  const [vue, setVue] = useState<ReactNode>(null), [panne, setPanne] = useState(""), [tour, setTour] = useState(0), [mission, setMission] = useState(false);
  const [bas, setBas] = useState<ReactNode>(null);
  const defile = useRef<any>(null), y = useRef(new Animated.Value(0)).current, q = JSON.stringify(query), rang = useRef(0);
  const refresh = useCallback(() => setTour((n) => n + 1), []);
  const ecran = useMemo<Ecran>(() => ({ path, query, refresh, scrollTo: (h) => defile.current?.scrollTo({ y: h, animated: true }), focus: setMission, router: { refresh, push: (u) => va(u), replace: (u) => va(u, true), back: () => nav.back() } }), [path, q, refresh]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (visible) setCourant(ecran); }, [visible, ecran]);
  useEffect(() => {
    if (!visible) return;
    setCourant(ecran);
    const n = ++rang.current;
    if (!route) { va("/connexion", true); return; }
    void (async () => {
      try {
        const x = await route.charge().default({ params: route.params, searchParams: query });
        if (n === rang.current) { setVue(suite(x)); setPanne(""); }
      } catch (e) {
        if (n !== rang.current) return;
        if (e instanceof Redirige) { va(e.url, true); return; }
        setPanne(e instanceof HorsLigne ? e.message : "Cet écran n'a pas pu s'ouvrir.");
      }
    })();
  }, [visible, tour, path, q]); // eslint-disable-line react-hooks/exhaustive-deps
  // Un message « enregistré » ou « erreur » s'affiche en haut : on y remonte, comme le site.
  useEffect(() => { if (query.ok || query.error) defile.current?.scrollTo({ y: 0, animated: true }); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  const compte = route?.genre === "compte", client = route?.genre === "client", token = route?.params.token;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Barre = compte ? composant(require("site/components/agent/cleaner-dock").CleanerDock) : null;
  return (
    <EcranCtx.Provider value={ecran}><DefileCtx.Provider value={{ y, vue: defile }}>
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: "#ffffff" }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Animated.ScrollView ref={defile} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" scrollEventThrottle={16} contentInsetAdjustmentBehavior="never"
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { y } } }], { useNativeDriver: Platform.OS !== "web" })}
          contentContainerStyle={compte ? { paddingHorizontal: 16, paddingTop: 20 + safe.top, paddingBottom: 128, flexGrow: 1 } : client ? { flexGrow: 1, paddingTop: safe.top, paddingBottom: safe.bottom } : { flexGrow: 1, paddingBottom: safe.bottom }}>
          <PoseCtx.Provider value={setBas}><Filet cle={`${path}?${q}#${tour}`} refaire={refresh}>{vue}</Filet></PoseCtx.Provider>
          {vue || panne ? null : <View style={{ paddingVertical: 160 }}><ActivityIndicator size="large" color="#004aad" /></View>}
          {panne && !vue ? <HorsLigneVue texte={panne} refaire={refresh} /> : null}
        </Animated.ScrollView>
        {client && <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, height: safe.top, backgroundColor: "#ffffff", zIndex: 20 }} />}
        {bas}
        {Barre && !mission && <BarreCtx.Provider value={true}><Barre token={token} /></BarreCtx.Provider>}
      </KeyboardAvoidingView>
    </DefileCtx.Provider></EcranCtx.Provider>
  );
}
/** Un écran qui ne peut pas se dessiner n'éteint jamais l'application : message clair et « Réessayer ». */
class Filet extends Component<{ cle: string; refaire: () => void; children?: ReactNode }, { panne: boolean }> {
  state = { panne: false };
  static getDerivedStateFromError() { return { panne: true }; }
  componentDidUpdate(avant: { cle: string }) { if (this.state.panne && avant.cle !== this.props.cle) this.setState({ panne: false }); }
  render() { return this.state.panne ? <HorsLigneVue texte="Cet écran n'a pas pu s'ouvrir. Rien n'est perdu." refaire={this.props.refaire} /> : this.props.children; }
}
/** Pas de réseau : même présentation que les messages plein écran du site. */
function HorsLigneVue({ texte, refaire }: { texte: string; refaire: () => void }) {
  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center gap-3 text-center">
      <h1 className="text-2xl font-extrabold">{/internet|indisponible/.test(texte) ? "Connexion impossible" : "Un instant…"}</h1>
      <p className="max-w-xs text-[var(--a-mute)]">{texte}</p>
      <button type="button" onClick={refaire} className="mt-2 rounded-2xl bg-[var(--a-pri)] px-6 py-3 font-extrabold text-white">Réessayer</button>
    </main>
  );
}
