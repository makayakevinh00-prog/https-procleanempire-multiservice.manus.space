import { router as nav, useIsFocused } from "expo-router";
import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Animated, KeyboardAvoidingView, Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HorsLigne } from "../pont/agent";
import { BarreCtx, composant, DefileCtx, PoseCtx, suite } from "../pont/dom";
import { dansApp, EcranCtx, setCourant, va, type Ecran } from "../pont/ecran";
import { Redirige } from "../pont/next-navigation";
import { ATTENTE, ouvrePage } from "../pont/ouverture";
import { GESTION } from "../pont/theme";
import { visite } from "../pont/visite";
import cadre from "./cadre";
import { trouve } from "./routes";

/**
 * Affiche une page du site comme un écran natif : même adresse, mêmes données, mêmes textes.
 * La page est recalculée quand le site ferait « refresh » (retour à l'écran, action réussie, nouvelles demandes).
 */
export function Page({ path, query }: { path: string; query: Record<string, string> }) {
  const safe = useSafeAreaInsets(), visible = useIsFocused(), q = JSON.stringify(query), route = useMemo(() => trouve(path, query), [path, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const [vue, setVueNue] = useState<ReactNode>(null), [vueNative, setVueNative] = useState(false), [panne, setPanne] = useState(""), [tour, setTour] = useState(0), [mission, setMission] = useState(false);
  const secours = route && "secours" in route ? route.secours : undefined, voulu = (route?.genre as string) === "natif", crm = !secours && (voulu || (route?.genre as string) === "crm"), natif = vue ? vueNative : voulu;
  const [bas, setBas] = useState<ReactNode>(null);
  const defile = useRef<any>(null), y = useRef(new Animated.Value(0)).current, rang = useRef(0);
  const refresh = useCallback(() => setTour((n) => n + 1), []);
  const ecran = useMemo<Ecran>(() => ({ path, query, refresh, scrollTo: (h) => defile.current?.scrollTo({ y: h, animated: true }), focus: setMission, router: { refresh, push: (u) => va(u), replace: (u) => va(u, true), back: () => nav.back() } }), [path, q, refresh]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (visible) setCourant(ecran); }, [visible, ecran]);
  useEffect(() => {
    if (!visible) return;
    setCourant(ecran);
    const n = ++rang.current;
    if (!route) { va(GESTION ? "/" : "/connexion", true); return; }
    void (async () => {
      try {
        const ailleurs = crm ? await cadre.garde(path) : null, avant = cadre.lectures();
        if (n !== rang.current) return;
        if (ailleurs) { va(ailleurs, true); return; }
        let vraiNatif = voulu;
        const demande = { params: route.params, searchParams: query }, page = ouvrePage(path, query, (s) => route.charge().default({ ...demande, searchParams: s }), (e) => (e instanceof Redirige ? e.url : null), dansApp).then((x) => { if (x !== null || !secours) return x; vraiNatif = false; return secours().default(demande); });
        // Réseau coupé : le dire vite, au lieu d'attendre toutes les nouvelles tentatives.
        const x = await (crm ? Promise.race([page, coupure(() => cadre.lectures() > avant, () => n !== rang.current, page)]) : page);
        if (n === rang.current && cadre.lectures() > avant) throw new HorsLigne("Pas de connexion internet.");
        if (n === rang.current) { setVueNative(vraiNatif); setVueNue(vraiNatif ? (x as ReactNode) : suite(x)); setPanne(""); }
      } catch (e) {
        if (n !== rang.current) return;
        if (e instanceof Redirige) { visite.note?.(path, "renvoi", e.url); va(e.url, true); return; }
        if (GESTION && !(e instanceof HorsLigne) && /network|fetch/i.test(String((e as Error)?.message))) e = new HorsLigne("Pas de connexion internet.");
        visite.note?.(path, "ko", String((e as Error)?.message ?? e));
        setPanne(e instanceof HorsLigne ? e.message : "Cet écran n'a pas pu s'ouvrir.");
      }
    })();
  }, [visible, tour, path, q]); // eslint-disable-line react-hooks/exhaustive-deps
  // Jamais de rond sans fin : passé ce délai, l'écran le dit. Si la page arrive quand même, elle s'affiche.
  const attend = !vue && !panne;
  useEffect(() => { if (!attend) return; const t = setTimeout(() => setPanne("Le chargement prend plus de temps que prévu."), ATTENTE); return () => clearTimeout(t); }, [attend, path, q]);
  // Dessiné et toujours debout une seconde plus tard.
  useEffect(() => { if (!vue || !visite.note) return; const t = setTimeout(() => visite.note?.(path, "ok", ""), 1000); return () => clearTimeout(t); }, [vue, path]);
  // Un message « enregistré » ou « erreur » s'affiche en haut : on y remonte, comme le site.
  useEffect(() => { if (query.ok || query.error) defile.current?.scrollTo({ y: 0, animated: true }); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  const compte = route?.genre === "compte", client = route?.genre === "client" || !!secours, token = route?.params.token;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Barre = compte ? composant(require("site/components/agent/cleaner-dock").CleanerDock) : null;
  return (
    <EcranCtx.Provider value={ecran}><DefileCtx.Provider value={{ y, vue: defile }}>
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: crm ? "#f2f5fb" : "#ffffff" }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        {crm && <cadre.Haut path={path} natif={natif && !!vue} query={query} />}
        {natif && vue ? <Filet path={path} cle={`${path}#${tour}`} refaire={refresh}>{vue}</Filet> : <Animated.ScrollView ref={defile} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" scrollEventThrottle={16} contentInsetAdjustmentBehavior="never"
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { y } } }], { useNativeDriver: Platform.OS !== "web" })}
          contentContainerStyle={crm ? { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 110 + safe.bottom, flexGrow: 1 } : compte ? { paddingHorizontal: 16, paddingTop: 20 + safe.top, paddingBottom: 128, flexGrow: 1 } : client ? { flexGrow: 1, paddingTop: safe.top, paddingBottom: safe.bottom } : { flexGrow: 1, paddingBottom: safe.bottom }}>
          <PoseCtx.Provider value={setBas}><Filet path={path} cle={`${path}?${q}#${tour}`} refaire={refresh}>{crm && vue ? <cadre.Entete path={path} /> : null}{crm && vue ? <cadre.Scene>{vue}</cadre.Scene> : vue}</Filet></PoseCtx.Provider>
          {vue || panne ? null : <View style={{ paddingVertical: 160 }}><ActivityIndicator size="large" color="#004aad" /></View>}
          {panne && !vue ? <HorsLigneVue texte={panne} refaire={() => { setPanne(""); refresh(); }} choisir={!GESTION} /> : null}
        </Animated.ScrollView>}
        {crm && <cadre.Bas path={path} />}
        {client && !(natif && vue) && <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, height: safe.top, backgroundColor: "#ffffff", zIndex: 20 }} />}
        {bas}
        {Barre && !mission && <BarreCtx.Provider value={true}><Barre token={token} /></BarreCtx.Provider>}
      </KeyboardAvoidingView>
    </DefileCtx.Provider></EcranCtx.Provider>
  );
}
/** Échoue deux secondes et demie après la première lecture perdue, si la page n'est toujours pas prête. */
function coupure(perdue: () => boolean, finie: () => boolean, page: Promise<unknown>) {
  return new Promise<never>((_, non) => {
    let depuis = 0; const t = setInterval(() => { if (finie()) { clearInterval(t); return; } if (perdue()) { depuis ||= Date.now(); if (Date.now() - depuis > 2500) { clearInterval(t); non(new HorsLigne("Pas de connexion internet.")); } } }, 250);
    void page.finally(() => clearInterval(t)).catch(() => undefined);
  });
}
/** Un écran qui ne peut pas se dessiner n'éteint jamais l'application : message clair et « Réessayer ». */
class Filet extends Component<{ path: string; cle: string; refaire: () => void; children?: ReactNode }, { panne: boolean }> {
  state = { panne: false };
  static getDerivedStateFromError() { return { panne: true }; }
  componentDidCatch(e: Error) { visite.note?.(this.props.path, "ko", String(e?.message ?? e)); }
  componentDidUpdate(avant: { cle: string }) { if (this.state.panne && avant.cle !== this.props.cle) this.setState({ panne: false }); }
  render() { return this.state.panne ? <HorsLigneVue texte="Cet écran n'a pas pu s'ouvrir. Rien n'est perdu." refaire={this.props.refaire} /> : this.props.children; }
}
/** Pas de réseau : même présentation que les messages plein écran du site. */
function HorsLigneVue({ texte, refaire, choisir }: { texte: string; refaire: () => void; choisir?: boolean }) {
  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center gap-3 text-center">
      <h1 className="text-2xl font-extrabold">{/internet|indisponible/.test(texte) ? "Connexion impossible" : "Un instant…"}</h1>
      <p className="max-w-xs text-[var(--a-mute)]">{texte}</p>
      <button type="button" onClick={refaire} className="mt-2 rounded-2xl bg-[var(--a-pri)] px-6 py-3 font-extrabold text-white">Réessayer</button>
      {choisir && <a href="/connexion?choisir=1" className="px-4 py-3 text-[15px] font-bold text-[var(--a-pri)]">Changer d'espace ou me connecter</a>}
    </main>
  );
}
