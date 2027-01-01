import { BlurView } from "expo-blur";
import * as ImagePicker from "expo-image-picker";
import { Children, createContext, createElement, Fragment, isValidElement, useContext, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Alert, Animated, Easing, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, Polygon, Rect, Stop, Text as SvgText, Line, Polyline } from "react-native-svg";
import { ICONS } from "../components/icons-data";
import { confirmation, deconnecte } from "./actions";
import { CarteVue } from "./carte";
import { choisirDocument } from "./fichier";
import { estPhoto, Photo } from "./photo";
import { ecranCourant, SITE, useEcran, va } from "./ecran";
import { Redirige } from "./next-navigation";
import { Formulaire } from "./formulaire";
import { champs, type Image1 } from "./navigateur";
import { GESTION } from "./theme";
import { couleur, ENCRE, styleTexte, tw, vars, VARS, type Texte, type Tw } from "./tw";

/**
 * Affiche les balises des écrans du site avec de vrais composants natifs, en suivant les règles d'un navigateur :
 * texte hérité, blocs empilés, marges fusionnées, rangées et grilles.
 */
/** Réglages de base du site (globals.css, « body ») : 15 px, interligne 1,55, lettres resserrées de 0,045 px. */
const BASE: Texte = { size: 15, weight: 400, lh: 1.55, ls: 0, lsPx: -0.045, color: ENCRE };
const TexteCtx = createContext<Texte>(BASE);
const DansTexte = createContext(false);
type Inj = { row?: boolean; plie?: boolean; item?: boolean; mt?: number; prev?: number; line?: string; grow?: boolean; marker?: string; col?: number; dit?: (bas: number) => void };
const InjCtx = createContext<Inj | null>(null);
/** Largeur des colonnes d'un tableau : place minimale (plus long mot) et place idéale (texte entier), comme un navigateur. */
const ColonnesCtx = createContext<[number, number][]>([]);
const ecrit = (n: any): string => (typeof n === "string" || typeof n === "number" ? String(n) : Array.isArray(n) ? n.map(ecrit).join("") : isValidElement(n) ? ecrit((n.props as any).p?.children ?? (n.props as any).children) : "");
function colonnes(list: any[], out: [number, number][] = []) {
  for (const e of list) {
    const enfants = plat((e as any)?.props?.p?.children);
    if (tag(e) !== "tr") { if (typeof e !== "string") colonnes(enfants, out); continue; }
    enfants.forEach((c, i) => { const x = ecrit(c), o = out[i] ?? [0, 0]; out[i] = [Math.max(o[0], ...x.split(/ (?=[a-zA-ZÀ-ÿ0-9])/).map((m) => m.length)), Math.max(o[1], x.length)]; });
  }
  return out;
}
const OuvertCtx = createContext(false);
/** Barre du bas : « fixed » y veut dire « posé en bas de l'écran ». Ailleurs, c'est un écran par-dessus. */
export const BarreCtx = createContext(false);
/** Une barre fixée en bas de la page du site se pose par-dessus l'écran, sans bloquer le défilement. */
export const PoseCtx = createContext<((barre: ReactNode) => void) | null>(null);
function Pose({ p }: { p: any }) {
  const pose = useContext(PoseCtx);
  useLayoutEffect(() => { pose?.(<BarreCtx.Provider value={true}><El tag="div" p={p} /></BarreCtx.Provider>); return () => pose?.(null); }, [p, pose]);
  return null;
}
export const DefileCtx = createContext<{ y: Animated.Value; vue: { current: any } } | null>(null);
type Form = { champs: Map<string, () => [string, any] | null>; verifie: Map<string, () => string | null>; envoie: () => void; occupe: boolean; elements: Map<string, Controle> };
/** Une case du formulaire, telle que le site la manipule : lire, remplir, écouter. */
type Controle = { value: string; addEventListener: (e: string, f: () => void) => void; removeEventListener: (e: string, f: () => void) => void };
/** Donne au formulaire la case « name » (avant les effets des composants, qui la cherchent dès l'ouverture). */
function useControle(form: Form | null, name: string | undefined, lit: () => string, ecrit: (v: string) => void) {
  const m = useRef({ lit, ecrit, oreilles: new Set<() => void>() }).current; m.lit = lit; m.ecrit = ecrit;
  useLayoutEffect(() => {
    if (!GESTION || !form || !name) return;
    const c: Controle = { get value() { return m.lit(); }, set value(v) { m.ecrit(String(v)); }, addEventListener: (_e, f) => void m.oreilles.add(f), removeEventListener: (_e, f) => void m.oreilles.delete(f) };
    form.elements.set(name, c); return () => { if (form.elements.get(name) === c) form.elements.delete(name); };
  }, [form?.elements, name, m]);
  const v = lit(), avant = useRef(v); useEffect(() => { if (avant.current !== v) { avant.current = v; m.oreilles.forEach((f) => f()); } }, [v, m]);
}
/** Ce que le site demande à un formulaire ou à un bloc (« ref ») : le retrouver, l'envoyer, l'amener à l'écran. */
const poigneeForm = (f: Form) => ({ elements: { namedItem: (n: string) => f.elements.get(n) ?? null }, requestSubmit: () => void setTimeout(f.envoie, 0), reset() {}, addEventListener() {}, removeEventListener() {} });
const FormCtx = createContext<Form | null>(null);
const LabelCtx = createContext<{ cible: { current: (() => void) | null } } | null>(null);
let numero = 0;
const useId1 = () => useRef(`c${++numero}`).current;

/** Textes du site qui parlent du navigateur : dans l'application, ils parlent de l'application. */
const TEXTES: [RegExp, string][] = [
  [/menu de votre navigateur › Imprimer › Enregistrer en PDF/, "touchez ici, puis Partager › Imprimer"],
  [/réglages du téléphone, puis le navigateur \(Safari ou Chrome\)/, "Réglages de l'iPhone, puis PCE"],
  [/Nettoyeur, agent, livreur ou conciergerie \?/, "Nettoyeur ou client ? Utilisez l'application PCE."],
  [/votre abonnement n'est pas actif : démarrez ou reprenez votre abonnement pour retrouver votre espace/, "Votre espace n'est pas actif pour le moment. Écrivez-nous à contact@procleanempire.com"],
  [/Autorisez la localisation dans votre navigateur/, "Autorisez la localisation dans les Réglages de l'iPhone"]
];
const adapte = (s: string) => TEXTES.reduce((x, [a, b]) => x.replace(a, b), s);

// ───────── Composants du site ─────────
const enveloppes = new WeakMap<any, any>();
/** Un composant qui renvoie plusieurs balises côte à côte : elles se rangent comme si elles étaient écrites dans la page. */
export const suite = (r: any) => (isValidElement(r) && r.type === Fragment ? <Suite>{(r.props as any).children}</Suite> : r);
function Suite({ children }: { children?: ReactNode }) {
  const inj = useContext(InjCtx), t = useContext(TexteCtx), dansTexte = useContext(DansTexte), list = useMemo(() => plat(children), [children]);
  if (dansTexte || inj?.item || inj?.grow) return <>{children}</>;
  return <InjCtx.Provider value={null}><Contenu list={list} k={{ ...lis(""), space: inj?.mt, rang: inj?.mt == null ? 0 : 1 }} t={t} haut={inj?.prev} /></InjCtx.Provider>;
}
/** Un composant du site peut attendre des données (composant serveur) : on affiche le précédent tant que le nouveau n'est pas prêt. */
export function composant(type: any) {
  if (type.prototype?.isReactComponent) return type;
  let w = enveloppes.get(type);
  if (!w) { w = (props: any) => { const r = type(props); return r && typeof r.then === "function" ? <Attend p={r} /> : suite(r); }; w.displayName = type.displayName ?? type.name; enveloppes.set(type, w); }
  return w;
}
function Attend({ p }: { p: Promise<ReactNode> }) {
  const [n, setN] = useState<ReactNode>(null);
  useEffect(() => { let mort = false; p.then((x) => { if (!mort) setN(x); }, () => undefined); return () => { mort = true; }; }, [p]);
  return suite(n);
}

// ───────── Analyse des enfants ─────────
const BLOCS = new Set(["div", "p", "section", "article", "header", "main", "nav", "ul", "ol", "li", "h1", "h2", "h3", "form", "fieldset", "legend", "details", "summary", "table", "thead", "tbody", "tr", "td", "th", "figure", "figcaption", "aside", "footer", "dl", "dt", "dd", "pre"]);
const GRAS: Record<string, string> = { b: "font-bold", th: "font-bold", strong: "font-bold", button: "text-center", h1: "", figcaption: "", ...(GESTION ? { em: "text-primary", pre: "whitespace-pre-wrap" } : {}) };
const tag = (e: any): string | null => (isValidElement(e) && (e as any).type === El ? (e as any).props.tag : null);
const classe = (e: any): string => String((e as any).props.p?.className ?? "");
const memo = new Map<string, Tw>();
const lis = (c: string, safe?: { top: number; bottom: number }): Tw => { if (/safe-area/.test(c)) return tw(c, safe); let k = memo.get(c); if (!k) memo.set(c, (k = tw(c))); return k; };

function plat(children: ReactNode, out: any[] = [], pre = ""): any[] {
  Children.toArray(children).forEach((c: any) => {
    if (typeof c === "string" || typeof c === "number") { const s = String(c); if (typeof out[out.length - 1] === "string") out[out.length - 1] += s; else out.push(s); }
    else if (isValidElement(c) && c.type === Fragment) plat((c.props as any).children, out, `${pre}${c.key ?? ""}/`);
    else if (isValidElement(c)) out.push(pre ? createElement(c.type as any, { ...(c.props as any), key: `${pre}${c.key}` }) : c);
  });
  return out;
}
type Genre = "texte" | "ligne" | "bloc" | "rien";
/** « texte » : coule dans la phrase ; « ligne » : pastille ou bouton posé sur la ligne ; « bloc » : prend sa propre ligne. */
function genre(e: any): Genre {
  if (typeof e === "string") return e.trim() ? "texte" : "rien";
  const t = tag(e); if (!t) return (e as any)?.type?.__genre ?? "bloc";
  if (t === "style" || t === "script") return "bloc";
  if (t === "br") return "texte";
  const k = lis(classe(e)), p = (e as any).props.p ?? {};
  if (k.disp === "hidden" && t !== "img" && t !== "input") return k.openShow ? "ligne" : "rien";
  if (t === "dialog" || t === "datalist") return "bloc";
  if (k.pos === "absolute" || k.pos === "fixed") return "bloc";
  if (t.startsWith("icon:")) return k.disp === "inline" ? "texte" : "bloc";
  if (t === "input" && (p.type === "hidden" || (p.type === "file" && !(GESTION && p.name)) || k.disp === "hidden")) return "bloc";
  if (k.disp === "inline-flex" || k.disp === "inline-block") return "ligne";
  if (k.disp && k.disp !== "inline") return "bloc";
  if (t === "button" || t === "input" || t === "select" || t === "textarea") return "ligne";
  if (t === "img" || t === "svg" || t === "video" || BLOCS.has(t)) return "bloc";
  if (plat(p.children).some((c) => { const g = genre(c); return g === "bloc" || (t === "label" && g === "ligne"); })) return "bloc";
  if (k.s.backgroundColor || k.s.paddingLeft || p.style?.background) return "ligne";
  return "texte";
}
const propre = (s: string, pre?: boolean) => adapte(pre ? s : s.replace(/[ \t\r\n]+/g, " "));

/** Un seul mot : un navigateur ne le coupe jamais. */
const insecable = (x: string) => !!x.trim() && !/[ \n\t]/.test(x.trim());
/** Composants du CRM qui se posent dans la phrase (chiffre, pastille) au lieu de prendre leur propre ligne. */
export function surLaLigne(types: any[], g: "texte" | "ligne") { for (const t of types) if (t) composant(t).__genre = g; }
function Phrase({ parts, t, seul, style }: { parts: any[]; t: Texte; seul?: number; style?: any }) {
  const l = parts.map((x, i) => (typeof x === "string" ? propre(i === 0 ? x.replace(/^\s+/, "") : i === parts.length - 1 ? x.replace(/\s+$/, "") : x, t.pre) : x));
  const ecran = useEcran(), lien = parts.some((x) => typeof x === "string" && TEXTES[0]![0].test(x));
  return <Text style={[styleTexte(t), style, GESTION && !natif && !seul && parts.length === 1 && typeof parts[0] === "string" && insecable(parts[0]) ? ({ whiteSpace: "nowrap" } as any) : null]} numberOfLines={seul ?? (GESTION && natif && parts.length === 1 && typeof parts[0] === "string" && insecable(parts[0]) ? 1 : undefined)} adjustsFontSizeToFit={GESTION && natif && !seul && parts.length === 1 && typeof parts[0] === "string" && insecable(parts[0])} minimumFontScale={0.6} onPress={lien && ecran ? () => (globalThis as any).print?.() : undefined} allowFontScaling={false}><DansTexte.Provider value={true}>{l.map((x, i) => (typeof x === "string" ? x : <Fragment key={x.key ?? i}>{x}</Fragment>))}</DansTexte.Provider></Text>;
}

/** Range les enfants d'une balise selon sa mise en page. */
function Contenu({ list, k, t, estBouton, haut = 0 }: { list: any[]; k: Tw; t: Texte; estBouton?: boolean; haut?: number }) {
  // Marge du bas annoncée par un composant du site : sert à la fusionner avec la marge du haut du suivant.
  const [bas, setBas] = useState<Record<string, number>>({});
  const items = list.filter((e) => genre(e) !== "rien" || (typeof e === "string" && t.pre));
  const inj = (e: any, i: number, v: Inj) => <InjCtx.Provider key={e.key ?? i} value={v}>{e}</InjCtx.Provider>;
  if (k.disp === "grid" && k.cols && k.cols.length > 1) {
    const n = k.cols.length, rows: any[][] = [];
    let libre = 0; const large = new Set<any[]>();
    items.forEach((e) => {
      const pleine = typeof e !== "string" && tag(e) && (lis(classe(e)).span ?? 1) >= n;
      if (pleine) { const r = [e]; large.add(r); rows.push(r); libre = 0; return; }
      if (!libre) { rows.push([]); libre = n; } rows[rows.length - 1]!.push(e); libre--;
    });
    return <>{rows.map((r, y) => (
      <View key={y} style={{ flexDirection: "row", columnGap: k.s.columnGap as number, alignItems: (k.s.alignItems as any) ?? "stretch" }}>
        {(large.has(r) ? [1] : k.cols!).map((c, x) => <View key={r[x]?.key ?? x} style={c === "auto" ? { flexShrink: 0 } : typeof c === "string" ? { width: Number(c) } : { flex: c, minWidth: 0 }}>{r[x] == null ? null : typeof r[x] === "string" ? <Phrase parts={[r[x]]} t={t} /> : inj(r[x], x, { grow: true })}</View>)}
      </View>
    ))}</>;
  }
  if (k.disp === "flex" || k.disp === "inline-flex" || k.disp === "grid") {
    const row = k.disp !== "grid" && k.s.flexDirection !== "column", plie = k.s.flexWrap === "wrap";
    return <>{items.map((e, i) => (typeof e === "string" ? <Phrase key={i} parts={[e]} t={t} style={row ? { flexShrink: GESTION && insecable(e) ? 0 : 1 } : undefined} seul={t.nowrap ? 1 : undefined} /> : inj(e, i, { item: true, row, plie, col: i })))}</>;
  }
  // Blocs empilés : les morceaux de phrase qui se suivent forment une ligne de texte.
  const out: any[] = []; let groupe: any[] = [], prev = haut, rang = k.rang ?? 0;
  const vide = (cle: string) => {
    if (!groupe.length) return;
    const g = groupe, els = g.filter((e) => typeof e !== "string"); groupe = []; prev = 0;
    if (g.every((e) => genre(e) === "ligne" || (typeof e === "string" && !e.trim()))) {
      out.push(<View key={cle} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: t.align === "center" ? "center" : t.align === "right" ? "flex-end" : "flex-start", ...(estBouton ? {} : { alignSelf: "stretch" }), ...(k.space && rang > 0 && lis(classe(els[0])).s.marginTop == null ? { marginTop: k.space } : {}) }}>{g.filter((e) => typeof e !== "string").map((e, i) => inj(e, i, { item: true, row: true }))}</View>);
    } else out.push(<Phrase key={cle} parts={g} t={t} seul={k.truncate || t.nowrap ? 1 : undefined} />);
    rang += els.length;
  };
  list.forEach((e, i) => {
    const g = genre(e);
    // Une balise cachée compte quand même dans l'espacement des suivantes (règle « space-y » du site).
    if (g === "rien" && !(typeof e === "string" && t.pre)) { if (typeof e !== "string") rang++; return; }
    if (g === "texte") { groupe.push(e); return; }
    if (g === "ligne") { const seul = lis(classe(e)).s.width === "100%"; if (seul) vide(`a${i}`); groupe.push(e); if (seul) vide(`l${i}`); return; }
    vide(`t${i}`);
    const z = tag(e) ? lis(classe(e)) : null, hors = z?.pos === "absolute" || z?.pos === "fixed" || tag(e) === "style" || (tag(e) === "input" && (z?.disp === "hidden" || (GESTION && (e as any).props.p?.type === "hidden")));
    out.push(inj(e, i, hors ? {} : { mt: rang > 0 ? k.space : undefined, prev, line: rang > 0 ? k.divide : undefined, marker: k.marker ? (k.marker === "disc" ? "•" : `${rang + 1}.`) : undefined, dit: z ? undefined : (b) => setBas((o) => ((o[i] ?? 0) === b ? o : { ...o, [i]: b })) }));
    rang++; if (!hors) { prev = z ? (typeof z.s.marginBottom === "number" ? z.s.marginBottom : 0) : bas[i] ?? 0; }
  });
  vide("fin");
  return <>{out}</>;
}

// ───────── Mouvements ─────────
let calme = false;
AccessibilityInfo.isReduceMotionEnabled?.().then((v) => { calme = v; }).catch(() => undefined);
AccessibilityInfo.addEventListener?.("reduceMotionChanged", (v) => { calme = v; });
const natif = Platform.OS !== "web";
const delai = (style: any) => Math.round(parseFloat(String(style?.animationDelay ?? "0")) * (/ms$/.test(String(style?.animationDelay ?? "")) ? 1 : 1000)) || 0;
function useMouvement(fx: string[], style: any, presse: boolean, press: Record<string, any>) {
  const entre = fx.includes("fx-in"), pop = fx.includes("fx-pop"), a = useRef(new Animated.Value(entre || pop ? 0 : 1)).current, z = useRef(new Animated.Value(1)).current, b = useRef(new Animated.Value(0)).current;
  const boucle = fx.find((f) => /^(animate-pulse|animate-ping|fx-radar|fx-float)$/.test(f));
  useEffect(() => { if (!(entre || pop)) return; if (calme) { a.setValue(1); return; } Animated.timing(a, { toValue: 1, duration: entre ? 600 : 400, delay: Math.max(0, delai(style)), easing: entre ? Easing.bezier(0.16, 1, 0.3, 1) : Easing.bezier(0.34, 1.56, 0.64, 1), useNativeDriver: natif }).start(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!boucle || calme) return;
    const d = delai(style), t = (v: number, ms: number, e = Easing.inOut(Easing.ease)) => Animated.timing(b, { toValue: v, duration: ms, easing: e, useNativeDriver: natif });
    const l = Animated.loop(boucle === "fx-radar" ? Animated.sequence([t(1, 3300, Easing.bezier(0.2, 0.6, 0.3, 1)), t(0, 0)]) : boucle === "fx-float" ? Animated.sequence([t(1, 3500), t(0, 3500)]) : boucle === "animate-ping" ? Animated.sequence([t(1, 1000), t(0, 0)]) : Animated.sequence([t(1, 1000), t(0, 1000)]));
    const w = setTimeout(() => l.start(), Math.max(0, d)); return () => { clearTimeout(w); l.stop(); };
  }, [boucle]); // eslint-disable-line react-hooks/exhaustive-deps
  const vise = presse ? press.scale ?? (fx.includes("fx-press") ? 0.96 : 1) : 1;
  useEffect(() => { Animated.timing(z, { toValue: vise, duration: 150, useNativeDriver: natif }).start(); }, [vise, z]);
  const tr: any[] = []; let opacity: any;
  if (entre) { tr.push({ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }, { scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.98, 1] }) }); opacity = a; }
  if (pop) { tr.push({ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }); opacity = a; }
  if (fx.includes("fx-press") || press.scale) tr.push({ scale: z });
  if (boucle === "fx-radar") { tr.push({ scale: calme ? 0.8 : b.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1.15] }) }); opacity = calme ? 0.25 : b.interpolate({ inputRange: [0, 0.001, 1], outputRange: [0, 0.75, 0] }); }
  if (boucle === "fx-float") tr.push({ translateY: b.interpolate({ inputRange: [0, 1], outputRange: [0, -10] }) }, { translateX: b.interpolate({ inputRange: [0, 1], outputRange: [0, 6] }) });
  if (boucle === "animate-pulse") opacity = b.interpolate({ inputRange: [0, 1], outputRange: [1, 0.5] });
  if (boucle === "animate-ping") { tr.push({ scale: b.interpolate({ inputRange: [0, 1], outputRange: [1, 2] }) }); opacity = b.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }); }
  return tr.length || opacity ? { ...(tr.length ? { transform: tr } : {}), ...(opacity ? { opacity } : {}) } : null;
}
function useBoucle(ms: number, retour = true) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { if (calme) return; const l = Animated.loop(Animated.sequence([Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.inOut(Easing.ease), useNativeDriver: natif }), retour ? Animated.timing(v, { toValue: 0, duration: ms, easing: Easing.inOut(Easing.ease), useNativeDriver: natif }) : Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: natif })])); l.start(); return () => l.stop(); }, [v, ms, retour]);
  return v;
}
const plein = StyleSheet.absoluteFill;
/** Grand bloc bleu nuit → bleu ProClean, avec son halo et son lent mouvement. */
function FondBleu({ rayon, connexion }: { rayon?: number; connexion?: boolean }) {
  const [d, setD] = useState({ w: 0, h: 0 }), v = useBoucle(14_000), R = 520;
  return (
    <View pointerEvents="none" style={[plein, { overflow: "hidden", borderRadius: rayon }]} onLayout={(e) => setD({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {connexion ? <View style={[plein, { backgroundImage: "linear-gradient(135deg, #14213d 0%, #0b3478 55%, #004aad 100%)" } as any]} />
        : <Animated.View style={{ position: "absolute", left: 0, top: 0, width: d.w * 1.7, height: d.h * 1.7, backgroundImage: "linear-gradient(135deg, #14213d 0%, #0a3478 45%, #004aad 100%)", transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, -d.w * 0.7] }) }, { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -d.h * 0.7] }) }] } as any} />}
      {connexion ? <Animated.View style={{ position: "absolute", left: -180, top: -260, width: R, height: R, backgroundImage: `radial-gradient(circle ${R / 2}px at 50% 50%, rgba(91,155,255,0.42) 0%, rgba(91,155,255,0) 65%)`, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, 420] }) }, { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, 160] }) }] } as any} />
        : d.w > 0 && <View style={[plein, { backgroundImage: `radial-gradient(${Math.round(d.w * 1.2)}px ${Math.round(d.h * 0.9)}px at 0px 0px, rgba(91,155,255,0.35) 0%, rgba(91,155,255,0) 60%)` } as any]} />}
    </View>
  );
}
function Reflet() {
  const [w, setW] = useState(0), v = useRef(new Animated.Value(-1)).current;
  useEffect(() => { if (calme) return; const l = Animated.loop(Animated.sequence([Animated.timing(v, { toValue: 1, duration: 3300, easing: Easing.inOut(Easing.ease), useNativeDriver: natif }), Animated.delay(2700), Animated.timing(v, { toValue: -1, duration: 0, useNativeDriver: natif })])); l.start(); return () => l.stop(); }, [v]);
  return <Animated.View pointerEvents="none" onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[plein, { backgroundImage: "linear-gradient(110deg, rgba(255,255,255,0) 35%, rgba(255,255,255,0.2) 50%, rgba(255,255,255,0) 65%)", transform: [{ translateX: v.interpolate({ inputRange: [-1, 1], outputRange: [-w || -999, w || -999] }) }] } as any]} />;
}
function Lueur({ r }: { r: number }) {
  const v = useBoucle(1200);
  return <Animated.View pointerEvents="none" style={[plein, { borderRadius: 9999, borderWidth: 24, margin: -24, borderColor: "rgba(255,255,255,0.35)", opacity: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.9, 0.5, 0] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [r / (r + 48), 1] }) }] }]} />;
}

// ───────── Dessins ─────────
const SVG: Record<string, any> = { defs: Defs, linearGradient: LinearGradient, stop: Stop, clipPath: ClipPath, a: G, g: G, path: Path, circle: Circle, text: SvgText, rect: Rect, line: Line, polyline: Polyline, polygon: Polygon };
const peint = (c: any, col: string) => (typeof c === "string" ? (c === "currentColor" ? col : vars(c)) : c);
function dessin(e: any, i: number, col: string): any {
  if (typeof e === "string") return e;
  const t = tag(e); if (!t) return isValidElement(e) && e.type === Fragment ? plat((e.props as any).children).map((x, j) => dessin(x, j, col)) : null;
  const { className: cl, style: _s, children, ...p } = (e as any).props.p, C = SVG[t]; if (!C) return null;
  if (GESTION) {
    const c = String(cl ?? "");
    if (/(^| )opacity-0( |$)/.test(c)) return null; // bulle affichée seulement au passage de la souris
    const k = lis(c), plein = /(?:^| )fill-(\S+)/.exec(c)?.[1];
    if (plein) p.fill = couleur(plein) ?? p.fill; if (k.t.color && (p.stroke === "currentColor" || p.fill === "currentColor")) col = k.t.color;
    if (k.t.size) p.fontSize = k.t.size; if (k.t.weight) p.fontWeight = k.t.weight;
    if (p.stopColor) p.stopColor = vars(p.stopColor);
    if (t === "a") { const { href } = p; delete p.href; delete p.scroll; delete p.onFocus; delete p.onBlur; return <C key={e.key ?? i} onPress={() => { p.onClick?.(); va(href); }}>{plat(children).map((x, j) => dessin(x, j, col))}</C>; }
  }
  if (p.fill) p.fill = peint(p.fill, col); if (p.stroke) p.stroke = peint(p.stroke, col);
  if (t === "text") { p.fontFamily = Number(p.fontWeight) >= 800 ? "Inter_800ExtraBold" : GESTION && !(Number(p.fontWeight) >= 600) ? "Inter_500Medium" : "Inter_700Bold"; delete p.fontWeight; }
  return <C key={e.key ?? i} {...p}>{t === "text" ? plat(children).join("") : plat(children).map((x, j) => dessin(x, j, col))}</C>;
}

function fond(style: any): any {
  if (!style) return {};
  const o: any = {}, bg = style.background ?? style.backgroundColor;
  if (typeof bg === "string") { if (/gradient/.test(bg)) o.backgroundImage = vars(bg); else o.backgroundColor = vars(bg); }
  for (const c of ["width", "height", "opacity", "borderRadius", "minHeight", "maxWidth", "boxShadow"]) if (style[c] != null) o[c] = typeof style[c] === "string" ? vars(style[c]) : style[c];
  return o;
}
const access = (p: any, t: string) => ({
  accessibilityLabel: p["aria-label"], accessibilityHint: p.title, ...(p["aria-hidden"] ? { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" as const } : {}),
  accessibilityRole: (p.role === "checkbox" || p.role === "switch" || p.role === "alert" || p.role === "tab" || p.role === "tablist" || p.role === "progressbar" || p.role === "timer" ? p.role : t === "button" ? "button" : t === "a" ? "link" : /^h\d$/.test(t) ? "header" : undefined) as any,
  accessibilityState: { ...(p.disabled ? { disabled: true } : {}), ...(p["aria-checked"] != null ? { checked: !!p["aria-checked"] } : {}), ...(p["aria-selected"] != null ? { selected: !!p["aria-selected"] } : {}), ...(p["aria-current"] ? { selected: true } : {}) },
  accessibilityLiveRegion: (p.role === "alert" ? "assertive" : p.role === "status" ? "polite" : undefined) as any
});

function Enfants({ table, ...c }: { table?: boolean } & Parameters<typeof Contenu>[0]) {
  const cols = useMemo(() => (table ? colonnes(c.list) : null), [table, c.list]);
  return cols ? <ColonnesCtx.Provider value={cols}><Contenu {...c} /></ColonnesCtx.Provider> : <Contenu {...c} />;
}

// ───────── La balise ─────────
export function El({ tag: t, p, r }: { tag: string; p: any; r?: any }): any {
  const parent = useContext(TexteCtx), dansTexte = useContext(DansTexte), inj = useContext(InjCtx), safe = useSafeAreaInsets(), win = useWindowDimensions();
  const mesure = useContext(MesureCtx), barre = useContext(BarreCtx), ouvert = useContext(OuvertCtx), form = useContext(FormCtx), defile = useContext(DefileCtx);
  const [presse, setPresse] = useState(false);
  const cible = useRef<(() => void) | null>(null), pos = useRef<any>(null), [haut, setHaut] = useState<number | null>(null);
  const cls = `${GRAS[t] ?? ""} ${p.className ?? ""}`, k = lis(cls, safe);
  const cols = useContext(ColonnesCtx);
  const taille = useRef({ x: 0, y: 0, width: 0, height: 0 }), bloc = GESTION && r && !["dialog", "input", "textarea", "form"].includes(t) && !/^Carte/.test(String(p["aria-label"] ?? ""));
  useImperativeHandle(bloc ? r : undefined, () => ({
    closest: (x: string) => (x === "form" && form ? poigneeForm(form) : null), contains: () => true, scrollTop: 0, addEventListener() {}, removeEventListener() {}, focus() {},
    getBoundingClientRect: () => ({ ...taille.current, left: 0, top: 0, right: taille.current.width, bottom: taille.current.height }),
    scrollIntoView: () => { const v = defile?.vue.current; if (v && pos.current?.measureLayout) pos.current.measureLayout(v.getInnerViewRef?.() ?? v, (_x: number, y: number) => v.scrollTo({ y: Math.max(0, y - win.height * 0.55), animated: true }), () => undefined); }
  }), [form, defile]); // eslint-disable-line react-hooks/exhaustive-deps
  const move = useMouvement(k.fx, p.style, presse, k.press);
  const T = useMemo<Texte>(() => {
    const { _lh, ...own } = k.t as any, x: Texte = { ...parent, ...own };
    if (k.em) { x.size = Math.round(parent.size * k.em); x.lhPx = undefined; }
    if (own.size && own.lhPx == null) { x.lhPx = own.lh ? undefined : x.lhPx && parent.lhPx === x.lhPx ? undefined : x.lhPx; }
    if (own.lh) x.lhPx = undefined;
    if (own.ls != null) x.lsPx = undefined;
    if (t === "h1" && !/\ba-simple\b/.test(cls) && (!GESTION || ecranCourant()?.path === "/login")) { x.brand = true; x.weight = 700; x.ls = -0.005; x.lsPx = undefined; }
    if (p.style?.color) x.color = couleur(p.style.color) ?? vars(p.style.color);
    if (k.disp === "inline-flex" || k.disp === "flex") x.nowrap = own.nowrap ?? false;
    return x;
  }, [parent, k, p.style?.color, t, cls]);
  const list = useMemo(() => plat(p.children), [p.children]);
  const dit = inj?.dit, mb = typeof k.s.marginBottom === "number" ? k.s.marginBottom : 0;
  useLayoutEffect(() => { if (!dit || !mb) return; dit(mb); return () => dit(0); }, [mb]); // eslint-disable-line react-hooks/exhaustive-deps
  // Bloc sans marge intérieure : la marge du haut de son premier enfant se fond dans la sienne.
  const fusion = inj && !inj.item && !inj.grow && !flexible(k) && k.s.padding == null && k.s.paddingTop == null && !k.s.borderWidth && t !== "button" ? Math.max(0, Number(k.s.marginTop ?? inj.mt ?? 0) || 0) : 0;

  // Un bloc qui reste en haut quand la page défile (chronomètre de l'examen).
  const colle = k.pos === "sticky";

  // Créer un espace client (abonnement) se fait sur le site : aucun lien vers cet achat dans l'application.
  if (t === "a" && /^\/partenaire\/inscription/.test(p.href ?? "")) return null;
  if (t === "dialog") return <Dialogue p={p} r={r} />;
  if (t === "datalist" || (GESTION && t === "a" && HORS_GESTION.test(p.href ?? ""))) return null;
  if (k.openHidden && ouvert) return null;
  if (t === "style") return <CacheBarre css={String(p.dangerouslySetInnerHTML?.__html ?? "")} />;
  if (t === "script" || t === "video") return null;
  if (t === "br") return "\n";
  if (t === "input" && p.type === "date") return <ChampDate p={p} k={k} T={T} inj={inj} />;
  if (t === "input" && p.type === "datetime-local") return <DateHeure p={p} k={k} T={T} inj={inj} />;
  if (t === "input" && p.type === "time") return <Choix p={{ ...p, defaultValue: String(p.defaultValue ?? "11:00").slice(0, 5) }} k={k} T={T} list={HEURES} />;
  if (t === "input") return <Champ p={p} k={k} T={T} r={r} inj={inj} />;
  if (t === "select") return <Choix p={p} k={k} T={T} list={list} />;
  if (t === "textarea") return <Champ p={{ ...p, multiline: true }} k={k} T={T} r={r} inj={inj} />;
  if (t === "form") return <Formu p={p} k={k} T={T} inj={inj} r={r} />;
  if (t === "details") return <Details p={p} k={k} T={T} list={list} inj={inj} />;
  if (k.disp === "hidden" && t !== "img" && !(k.openShow && ouvert)) return null;

  if (dansTexte && !t.startsWith("icon:") && t !== "img" && t !== "svg" && genreDe(t, p) === "texte")
    return <Text style={{ ...styleTexte(T), textAlign: undefined }} onPress={t === "a" ? () => { p.onClick?.({ preventDefault() {}, stopPropagation() {} }); va(p.href); } : undefined} allowFontScaling={false}><TexteCtx.Provider value={T}>{GESTION && Number(k.s.marginLeft) > 0 ? "\u00a0" : null}{list.map((x, i) => (typeof x === "string" ? propre(x, T.pre) : <Fragment key={x.key ?? i}>{x}</Fragment>))}</TexteCtx.Provider></Text>;

  // Boîte : tailles, marges, place dans la rangée ou la pile.
  const s: any = { ...k.s, ...fond(p.style) };
  if (s.width === "auto") delete s.width; if (s.height === "auto") delete s.height;
  if (k.minScreen) s.minHeight = /vh\]/.test(cls) ? win.height * 0.7 : win.height; if (k.screen) s.height = win.height;
  if (k.ring) s.boxShadow = `0 0 0 ${k.ring.w}px ${k.ring.c}`;
  const row = !!inj?.row, item = !!inj?.item;
  if (item) { if (s.flexShrink == null) s.flexShrink = row && s.width == null && !T.nowrap ? 1 : 0; if (!row && s.flexBasis === 0 && (GESTION ? s.minHeight !== 0 : !k.minZero)) { delete s.flexBasis; } }
  if (GESTION && item && row) {
    if (s.flexBasis === 0 && inj?.plie && s.minWidth === 0) s.minWidth = 140; // rangée qui se plie : le texte garde une largeur lisible
    else if (s.flexBasis !== 0 && !k.minZero && s.width == null && insecable(ecrit(list)) && list.every((x) => typeof x === "string")) s.flexShrink = 0;
  }
  // « inline-flex » hors d'une rangée : la largeur de son contenu, pas celle de la page.
  if (GESTION && !item && (k.disp === "inline-flex" || k.disp === "inline-block") && s.width == null) s.alignSelf ??= parent.align === "center" ? "center" : parent.align === "right" ? "flex-end" : "flex-start";
  if (GESTION && s.height === "100%" && /\bpce-card\b/.test(cls)) delete s.height; // une carte de chiffre prend la hauteur de son texte
  if (GESTION && k.pos === "absolute" && k.fx.includes("pce-hero")) s.zIndex = 0; // fond d'une carte : sous son contenu
  // Dans une case de grille, « self-center » veut dire centré en hauteur.
  if (GESTION && inj?.grow && s.alignSelf) { if (s.alignSelf === "center") { s.marginTop = "auto"; s.marginBottom = "auto"; } if (k.disp !== "inline-flex") delete s.alignSelf; }
  else if (GESTION && inj?.grow && typeof s.height === "number") s.flexGrow = 0;
  else if (inj?.grow) s.flexGrow = 1;
  // La légende d'un groupe de champs est à cheval sur le bord du cadre.
  if (t === "legend") { const h = Math.round((T.lhPx ?? T.size * T.lh) / 2); s.marginTop = -16 - h; s.marginBottom = (Number(s.marginBottom) || 0) + 16; }
  if (inj && !item) { const m = s.marginTop ?? inj.mt; if (typeof m === "number") s.marginTop = (m < 0 ? m : Math.max(m, inj.prev ?? 0) - (inj.prev ?? 0)); }
  if (t === "fieldset" && list.some((e) => tag(e) === "legend")) s.marginTop = (Number(s.marginTop) || 0) + 10;
  if (inj?.line) { s.borderTopWidth = 1; s.borderTopColor = inj.line; }
  if (k.center && k.pos !== "absolute") { if (s.width == null && !item && !k.fitW && k.disp !== "inline-flex") s.width = "100%"; s.alignSelf = "center"; }
  if (k.blur && s.backgroundColor) { s.backgroundImage = `radial-gradient(circle at 50% 50%, ${s.backgroundColor} 0%, rgba(255,255,255,0) 70%)`; delete s.backgroundColor; }
  if (k.openRotate && ouvert) s.transform = [{ rotate: "180deg" }];
  if (k.fx.includes("fx-radar")) Object.assign(s, { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, borderRadius: 9999, borderWidth: 2, borderColor: "rgba(255,255,255,0.6)" });
  if (k.fx.includes("fx-shine")) s.overflow = "hidden";
  const flex = k.disp === "flex" || k.disp === "inline-flex";
  if (flex) { s.flexDirection ??= "row"; if (s.alignItems == null) s.alignItems = s.flexDirection === "row" ? "stretch" : "stretch"; } else if (k.disp !== "grid") { delete s.alignItems; delete s.justifyContent; }
  if (k.disp === "grid") { delete s.alignItems; delete s.columnGap; }

  if (t.startsWith("icon:")) {
    const w = s.width ?? p.size ?? 24, h = s.height ?? p.size ?? 24; delete s.width; delete s.height; delete s.flexShrink;
    const col = T.color;
    return <View {...access({ "aria-hidden": true, ...p }, t)} style={[{ width: w, height: h, flexShrink: 0 }, s, dansTexte ? { transform: [{ translateY: 4 }] } : null]}><Svg width={w} height={h} viewBox="0 0 24 24" fill={peint(p.fill ?? "none", col)} stroke={col} strokeWidth={p.strokeWidth ?? 2} strokeLinecap="round" strokeLinejoin="round">{(ICONS as any)[t.slice(5)].map(([n, a]: any, i: number) => createElement(SVG[n] ?? Path, { key: i, ...a }))}</Svg></View>;
  }
  if (t === "svg") {
    const [, , vw = 24, vh = 24] = String(p.viewBox ?? "").split(/\s+/).map(Number);
    if (s.height == null || s.width == null) s.aspectRatio = vw / vh;
    return <View {...access(p, t)} style={s}><Svg width="100%" height="100%" viewBox={p.viewBox} preserveAspectRatio={p.preserveAspectRatio} fill={peint(p.fill ?? "none", T.color)}>{list.map((x, i) => dessin(x, i, T.color))}</Svg></View>;
  }
  if (t === "img") {
    const cache = k.disp === "hidden", src = String(p.src ?? "");
    if (s.height != null && s.width == null && p.width) s.aspectRatio = p.width / p.height;
    if (GESTION && estPhoto(src)) return <Photo src={src} alt={p.alt} style={s} fit={k.fit} />;
    return <Image accessibilityLabel={p.alt || undefined} source={{ uri: src.startsWith("/") ? SITE + src : src }} onLoad={() => p.onLoad?.({})} onError={() => p.onError?.({})} resizeMode={k.fit ?? "contain"} style={[s, cache ? { position: "absolute", width: 1, height: 1, opacity: 0 } : null]} />;
  }

  // Une cellule se mesure une première fois, puis toute sa colonne prend la plus grande largeur.
  const action = t === "a" || t === "button" || t === "summary" || !!p.onClick || (t === "label" && !p.htmlFor);
  const presser = () => {
    if (p.disabled) return;
    if (t === "label") { cible.current?.(); return; }
    p.onClick?.({ preventDefault() {}, stopPropagation() {}, target: {}, currentTarget: {} });
    if (t === "a" && p.href) va(p.href);
    if (t === "button" && p.type !== "button" && !p.onClick && form) form.envoie();
    if (t === "summary") (p.__bascule as any)?.();
  };
  if (t === "button" && !flex) s.justifyContent = "center";
  if (t === "button" && (p.disabled || (form?.occupe && p.type !== "button"))) s.opacity = k.offOpacity ?? s.opacity ?? (form?.occupe ? 0.6 : 1);
  if (presse) { if (k.press.opacity) s.opacity = k.press.opacity; if (k.press.bg) s.backgroundColor = k.press.bg; }
  const verre = k.fx.includes("fx-glass"); if (verre) s.backgroundColor = "transparent";
  const decor = <>
    {verre && <View pointerEvents="none" style={[plein, { borderRadius: s.borderRadius, overflow: "hidden" }]}><BlurView intensity={60} tint="light" style={[plein, { backgroundColor: "rgba(255,255,255,0.78)" }]} /></View>}
    {k.fx.includes("fx-hero") && <FondBleu rayon={s.borderRadius} />}
    {k.fx.includes("pce-hero") && <FondBleu connexion />}
    {k.fx.includes("fx-glow") && !calme && <Lueur r={Number(s.width) || 144} />}
  </>;
  const col = cols[inj?.col ?? -1], td = mesure && (t === "td" || t === "th") ? { width: mesure.largeur(inj?.col ?? 0, Number(p.colSpan ?? 1)), flexShrink: 0, justifyContent: "center" as const } : t === "td" || t === "th" ? { flexGrow: col ? Math.max(0.5, col[1] - col[0]) : 1, flexShrink: 1, flexBasis: col ? col[0] * T.size * 0.66 + 2 : 0, minWidth: 0, paddingHorizontal: 1, justifyContent: "center" as const } : null;
  const corps = (
    <TexteCtx.Provider value={T}><DansTexte.Provider value={false}><InjCtx.Provider value={null}>
      {decor}
      {inj?.marker && <Text style={[styleTexte(T), { position: "absolute", left: -20, width: 16, textAlign: "right" }]} allowFontScaling={false}>{inj.marker}</Text>}
      <Enfants table={t === "table"} list={list} k={t === "tr" ? { ...k, disp: "flex" } : p.__rang ? { ...k, rang: 1 } : k} t={T} estBouton={t === "button"} haut={fusion} />
      {k.fx.includes("fx-shine") && <Reflet />}
      {k.apres ? <View pointerEvents="none" style={{ position: "absolute", ...(lis(k.apres).s as any) }} /> : null}
    </InjCtx.Provider></DansTexte.Provider></TexteCtx.Provider>
  );
  if (GESTION && t === "div" && /^Carte/.test(String(p["aria-label"] ?? ""))) return <CarteVue r={r} nom={p["aria-label"]} style={s} />;
  // Tableau ou barre d'onglets plus large que l'écran : on fait défiler du doigt, comme sur le site.
  if (GESTION && k.large) return <Large s={s} table={list.some((e) => tag(e) === "table")} flex={flex}><TexteCtx.Provider value={T}><DansTexte.Provider value={false}><InjCtx.Provider value={null}><Enfants list={list} k={k} t={T} /></InjCtx.Provider></DansTexte.Provider></TexteCtx.Provider></Large>;
  if (GESTION && t === "table") return <Tableau list={list} t={T} s={s} />;
  if (GESTION && k.touche && k.maxVh) return <ScrollView style={[s, { flexGrow: 0, maxHeight: win.height * k.maxVh }]}>{corps}</ScrollView>;
  const style = [t === "tr" ? { flexDirection: "row" as const } : null, td, s, move];

  if (k.pos === "fixed" && !barre && !/\binset-0\b/.test(cls)) return <Pose p={p} />;
  if (k.pos === "fixed" && !barre) {
    for (const c of ["top", "bottom", "left", "right"]) delete s[c];
    return <Modal transparent visible animationType="fade" statusBarTranslucent onRequestClose={() => p.onClick?.({ stopPropagation() {} })}><Pressable accessible={false} onPress={p.onClick ? presser : undefined} style={[{ flex: 1 }, s]}>{corps}</Pressable></Modal>;
  }
  if (barre && k.pos === "fixed") s.position = "absolute";
  if (colle && defile) {
    const top = typeof s.top === "number" ? s.top : 0; delete s.top;
    const seuil = haut == null ? null : haut - top - safe.top;
    return <Animated.View ref={pos} {...access(p, t)} onLayout={() => { const v = defile.vue.current; if (v && pos.current) pos.current.measureLayout(v.getInnerViewRef?.() ?? v, (_x: number, y: number) => setHaut(y), () => undefined); }} style={[s, { zIndex: 10 }, seuil == null ? null : { transform: [{ translateY: defile.y.interpolate({ inputRange: [seuil, seuil + 1], outputRange: [0, 1], extrapolateLeft: "clamp", extrapolateRight: "extend" }) }] }]}>{corps}</Animated.View>;
  }
  if (action) {
    const c = <APress {...access(p, t)} disabled={p.disabled} onPress={presser} onPressIn={() => setPresse(true)} onPressOut={() => setPresse(false)} style={style}>{corps}</APress>;
    return t === "label" ? <LabelCtx.Provider value={{ cible }}>{c}</LabelCtx.Provider> : c;
  }
  if (mesure && (t === "td" || t === "th") && !mesure.pret) return <View style={[s, { maxWidth: 260, flexShrink: 0 }]} onLayout={(e) => { if (Number(p.colSpan ?? 1) === 1) mesure.note(inj?.col ?? 0, e.nativeEvent.layout.width); }}>{corps}</View>;
  return <Animated.View ref={bloc ? pos : r} onLayout={bloc ? (e) => { taille.current = e.nativeEvent.layout; } : undefined} {...access(p, t)} style={style}>{corps}</Animated.View>;
}
const flexible = (k: Tw) => k.disp === "flex" || k.disp === "inline-flex" || k.disp === "grid" || k.disp === "inline-block";
const APress = Animated.createAnimatedComponent(Pressable);
const genreDe = (t: string, p: any): Genre => genre(createElement(El as any, { tag: t, p } as any));

/** Mission en cours : le site cache la barre du bas pour ne montrer que la mission. */
function CacheBarre({ css }: { css: string }) {
  const e = useEcran(), cache = /nav\[aria-label="Navigation"\]\{display:none/.test(css);
  useLayoutEffect(() => { if (!cache || !e) return; e.focus(true); return () => e.focus(false); }, [cache, e]);
  return null;
}

function Details({ p, k, T, list, inj }: { p: any; k: Tw; T: Texte; list: any[]; inj: Inj | null }) {
  const [o, setO] = useState(!!p.open);
  const tete = list.find((e) => tag(e) === "summary"), reste = list.filter((e) => e !== tete);
  const sp = tete ? { ...(tete as any).props.p } : {};
  if (tete && !/list-none/.test(String(sp.className))) { sp.className += " flex items-center"; sp.children = [<View key="v" style={{ width: 15, height: 11 }}><Svg width={10} height={10} viewBox="0 0 10 10" fill={couleur(/text-(\[var\(--a-(?:pri|bad)\)\])/.exec(String(sp.className))?.[1] ?? "") ?? T.color}><Path d={o ? "M0 1 H10 L5 9 Z" : "M1 0 V10 L9 5 Z"} /></Svg></View>, ...plat(sp.children)]; }
  sp.__bascule = () => setO((x) => !x); sp["aria-expanded"] = o;
  return <InjCtx.Provider value={inj}><OuvertCtx.Provider value={o}><TexteCtx.Provider value={T}><El tag="div" p={{ className: p.className, style: p.style, children: [tete ? <El key="s" tag="summary" p={sp} /> : null, ...(o ? reste : [])] }} /></TexteCtx.Provider></OuvertCtx.Provider></InjCtx.Provider>;
}

// ───────── Formulaires ─────────
function Formu({ p, inj, r }: { p: any; k: Tw; T: Texte; inj: Inj | null; r?: any }) {
  const ecran = useEcran(), dialogue = useContext(DialogueCtx), [occupe, setOccupe] = useState(false), encours = useRef(false);
  const m = useRef({ champs: new Map(), verifie: new Map(), elements: new Map<string, Controle>() }).current;
  const envoie = async () => {
    if (encours.current) return;
    for (const v of m.verifie.values()) { const e = v(); if (e) { Alert.alert("À compléter", e); if (Platform.OS === "web") (globalThis as any).__alerte = e; return; } }
    const fd = new Formulaire(); for (const c of m.champs.values()) { const x = c(); if (x) fd.append(x[0], x[1]); }
    encours.current = true; setOccupe(true);
    try {
      if (p.onSubmit) { await p.onSubmit({ preventDefault() {}, currentTarget: GESTION ? fd : {}, target: GESTION ? fd : {} }); if (!p.action) return; }
      // Recherche ou filtre : le formulaire change simplement d'adresse.
      if (GESTION && typeof p.action !== "function") { va(`${p.action || ecran?.path || "/"}?${[...fd.entries()].filter(([, v]) => v !== "").map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join("&")}`); return; }
      if (typeof p.action === "string") { if (/^\/connexion\/sortir/.test(p.action)) await deconnecte(String(fd.get("t") ?? "")); }
      else {
        if (GESTION) confirmation.faite = !!dialogue;
        const x = await p.action(fd); if (x?.__annule) return;
        dialogue?.ferme();
        if (x?.__panne) Alert.alert("ProClean", x.error); else if (!x?.__redirige) ecran?.refresh();
      }
    } catch (e) {
      if (!(e instanceof Redirige)) throw e;
      dialogue?.ferme(); va(e.url, true);
    } finally { encours.current = false; setOccupe(false); }
  };
  const ctx = useMemo<Form>(() => ({ ...m, envoie: () => void envoie(), occupe }), [occupe, p.action]); // eslint-disable-line react-hooks/exhaustive-deps
  const suit = useRef(envoie); suit.current = envoie;
  useImperativeHandle(GESTION ? r : undefined, () => poigneeForm({ ...ctx, envoie: () => void suit.current() }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const { action, method: _m, onSubmit: _o, ...reste } = p;
  return <InjCtx.Provider value={inj}><FormCtx.Provider value={ctx}><El tag="div" p={{ ...reste, __rang: typeof action === "function" ? 1 : 0 }} /></FormCtx.Provider></InjCtx.Provider>;
}
const CLAVIER: Record<string, any> = { numeric: "number-pad", tel: "phone-pad", email: "email-address", decimal: "decimal-pad" };
const SAISIE: Record<string, any> = { email: "emailAddress", "current-password": "password", "new-password": "newPassword", "one-time-code": "oneTimeCode", tel: "telephoneNumber", name: "name", "street-address": "fullStreetAddress", "postal-code": "postalCode", "address-level2": "addressCity" };

function Champ({ p, k, T, r, inj }: { p: any; k: Tw; T: Texte; r?: any; inj: Inj | null }) {
  const form = useContext(FormCtx), label = useContext(LabelCtx), id = useId1();
  const type = p.type ?? "text", coche = type === "checkbox" || type === "radio";
  const [val, setVal] = useState(String(p.defaultValue ?? p.value ?? "")), [on, setOn] = useState(!!(p.defaultChecked ?? p.checked)), [focus, setFocus] = useState(false), [film, setFilm] = useState(false);
  const ref = useRef<any>(null), v = useRef({ val, on }); v.current = { val: p.value != null && !coche && type !== "hidden" ? String(p.value) : val, on: p.checked ?? on };
  const caché = useRef({ value: String(p.value ?? p.defaultValue ?? "") }).current;
  if (type === "hidden" && p.id) champs[p.id] = caché;
  useEffect(() => { if (type !== "hidden" && !coche && p.defaultValue != null) setVal(String(p.defaultValue)); }, [p.defaultValue, type, coche]);
  useEffect(() => {
    if (!form || !p.name) return;
    form.champs.set(id, () => (type === "hidden" ? [p.name, caché.value] : coche ? (v.current.on ? [p.name, p.value ?? "on"] : null) : [p.name, v.current.val]));
    form.verifie.set(id, () => {
      if (type === "hidden" || coche) return p.required && coche && !v.current.on ? "Cochez la case pour continuer." : null;
      const x = v.current.val.trim();
      if (p.required && !x) return "Remplissez toutes les cases demandées.";
      if (!x) return null;
      if (type === "email" && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x)) return "Indiquez une adresse e-mail valide.";
      if (p.minLength && x.length < p.minLength) return `${p.minLength} caractères au moins.`;
      if (p.pattern && !new RegExp(`^(?:${p.pattern})$`).test(x)) return p.maxLength === 5 ? "Le code postal comporte 5 chiffres." : "Vérifiez la saisie.";
      if (type === "number" && (!Number.isFinite(Number(x)) || (p.min != null && Number(x) < p.min) || (p.max != null && Number(x) > p.max))) return `Indiquez un nombre entre ${p.min} et ${p.max}.`;
      return null;
    });
    return () => { form.champs.delete(id); form.verifie.delete(id); };
  });
  useControle(type === "file" || coche ? null : form, p.name, () => (type === "hidden" ? caché.value : v.current.val), (x) => { if (type === "hidden") caché.value = x; else setVal(x); });
  const bascule = () => { if (p.disabled) return; const n = type === "radio" ? true : !v.current.on; if (p.checked == null) setOn(n); p.onChange?.({ target: { checked: n, value: p.value } }); };
  if (label) label.cible.current = coche ? bascule : () => ref.current?.focus();

  const donne = (...f: Image1[]) => p.onChange?.({ target: { files: f, value: "" } });
  const choisir = async () => {
    if (/video/.test(p.accept ?? "")) { setFilm(true); return; }
    const camera = !!p.capture;
    const droit = camera ? await ImagePicker.requestCameraPermissionsAsync() : { granted: true };
    if (!droit.granted) { Alert.alert("Caméra", "Autorisez la caméra dans Réglages, PCE."); return; }
    const o = { mediaTypes: "images" as const, quality: 0.9, exif: false, ...(p.multiple && !camera ? { allowsMultipleSelection: true, selectionLimit: 20 } : {}) }, x = camera ? await ImagePicker.launchCameraAsync(o) : await ImagePicker.launchImageLibraryAsync(o), l = x.canceled ? [] : x.assets;
    if (l.length) donne(...l.map((a) => ({ uri: a.uri, width: a.width, height: a.height, type: "image/jpeg", name: "photo.jpg" })));
  };
  useImperativeHandle(type === "file" ? r : undefined, () => ({ click: () => void choisir(), value: "", files: null }), [p.onChange, p.accept]); // eslint-disable-line react-hooks/exhaustive-deps
  if (GESTION && type === "file" && p.name && k.disp !== "hidden") return <Fichiers p={p} T={T} />;
  if (type === "file") { const Film = film ? require("../ecrans/video-capture").FilmSimple : null; return Film ? <Film onFerme={() => setFilm(false)} onFilm={(images: Image1[]) => { setFilm(false); donne({ uri: images[0]!.uri, images }); }} /> : null; } // eslint-disable-line @typescript-eslint/no-require-imports
  if (type === "hidden" || k.disp === "hidden") return null;

  const s: any = { ...k.s }; if (inj?.item && s.width == null) s.flexShrink = 0;
  if (inj && !inj.item) { const m = s.marginTop ?? inj.mt; if (typeof m === "number") s.marginTop = Math.max(0, m - (inj.prev ?? 0)); }
  if (coche) {
    const x = v.current.on, c = k.accent ?? "#0075ff", w = Number(s.width ?? (GESTION ? 18 : 13)); delete s.width; delete s.height; if (GESTION) { delete s.borderColor; delete s.borderWidth; delete s.borderRadius; }
    return <Pressable accessibilityRole={type} accessibilityState={{ checked: x, disabled: !!p.disabled }} onPress={bascule} hitSlop={10} style={[{ width: w, height: w, flexShrink: 0, borderRadius: type === "radio" ? w : 4, borderWidth: x && type === "checkbox" ? 0 : 1.5, borderColor: x ? c : "#767676", backgroundColor: x && type === "checkbox" ? c : "#ffffff", alignItems: "center", justifyContent: "center" }, s]}>{x && (type === "radio" ? <View style={{ width: w * 0.6, height: w * 0.6, borderRadius: w, backgroundColor: c }} /> : <Svg width={w * 0.8} height={w * 0.8} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={4}><Path d="M20 6 9 17l-5-5" /></Svg>)}</Pressable>;
  }
  const { lineHeight: _l, ...ts } = styleTexte({ ...T, size: 16, lhPx: undefined, align: k.t.align ?? "left", nowrap: false }); // 16 px partout sur téléphone, comme le site
  const halo = /pce-champ/.test(p.className ?? "");
  return <TextInput ref={ref} value={v.current.val} editable={!p.disabled && !p.readOnly} onChangeText={(x) => { setVal(x); p.onChange?.({ target: { value: x } }); }} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} onSubmitEditing={p.multiline ? undefined : () => form?.envoie()}
    accessibilityLabel={p["aria-label"] ?? p.placeholder} placeholder={p.placeholder} placeholderTextColor="#9ca3af" multiline={p.multiline} maxLength={p.maxLength} secureTextEntry={type === "password"} autoFocus={p.autoFocus} autoCorrect={false} allowFontScaling={false}
    keyboardType={CLAVIER[p.inputMode ?? (type === "number" ? (GESTION ? "decimal" : "numeric") : type)] ?? "default"} textContentType={SAISIE[p.autoComplete ?? (type === "email" ? "email" : "")] ?? "none"} autoCapitalize={type === "email" || type === "password" || p.name === "iban" ? "none" : "sentences"}
    style={[ts, { minWidth: 0 }, p.multiline ? { minHeight: (p.rows ?? 3) * 24.8 + 22, lineHeight: 24.8, marginBottom: /\bblock\b/.test(String(p.className)) || inj?.item ? 0 : 7, textAlignVertical: "top", paddingTop: 10 } : null, s, focus ? { borderColor: VARS["--a-pri"], ...(halo ? { boxShadow: "0 0 0 4px rgba(0,74,173,0.22)" } : {}) } : null, Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : null] as any} />;
}

/** Choisir un fichier (PDF, photo) dans un formulaire : le nom choisi s'affiche, et le fichier part avec le formulaire. */
function Fichiers({ p, T }: { p: any; T: Texte }) {
  const form = useContext(FormCtx), id = useId1(), [f, setF] = useState<{ uri: string; type: string; name: string } | null>(null), garde = useRef(f); garde.current = f;
  useEffect(() => {
    if (!form) return;
    form.champs.set(id, () => (garde.current ? [p.name, garde.current] : null)); form.verifie.set(id, () => (p.required && !garde.current ? "Choisissez un fichier." : null));
    return () => { form.champs.delete(id); form.verifie.delete(id); };
  });
  const types = String(p.accept ?? "").split(",").filter((x) => x.includes("/"));
  return <Pressable accessibilityRole="button" accessibilityLabel={p["aria-label"] ?? "Choisir un fichier"} onPress={() => void choisirDocument(types).then((x) => x && setF(x)).catch(() => Alert.alert("PCE Gestion", "Ce fichier n'a pas pu être ouvert."))} style={{ minHeight: 44, borderRadius: 12, borderWidth: 1, borderStyle: "dashed", borderColor: "#98a2b3", paddingHorizontal: 14, justifyContent: "center", marginTop: 4 }}><Text numberOfLines={1} style={styleTexte({ ...T, size: 15, weight: 600, color: "#1d4ed8" })}>{f ? f.name : "Choisir un fichier"}</Text></Pressable>;
}
const HEURES = Array.from({ length: 96 }, (_, i) => { const v = `${String(Math.floor(i / 4)).padStart(2, "0")}:${String((i % 4) * 15).padStart(2, "0")}`; return <El key={v} tag="option" p={{ value: v, children: v.replace(":", " h ") }} />; });
const MOIS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
const jourIso = (a: number, m: number, j: number) => `${a}-${String(m + 1).padStart(2, "0")}-${String(j).padStart(2, "0")}`;
/** Une date : un petit calendrier, mois par mois, lundi en premier. */
function ChampDate({ p, k, T, inj }: { p: any; k: Tw; T: Texte; inj: Inj | null }) {
  const form = useContext(FormCtx), label = useContext(LabelCtx), id = useId1(), safe = useSafeAreaInsets(), auj = new Date();
  const [val, setVal] = useState(String(p.defaultValue ?? "")), [o, setO] = useState(false), [vu, setVu] = useState(() => { const d = val ? new Date(`${val}T12:00:00`) : auj; return [d.getFullYear(), d.getMonth()] as [number, number]; });
  useEffect(() => { if (!form || !p.name) return; form.champs.set(id, () => [p.name, val]); form.verifie.set(id, () => (p.required && !val ? "Choisissez une date." : null)); return () => { form.champs.delete(id); form.verifie.delete(id); }; });
  if (label) label.cible.current = () => setO(true);
  const [a, m] = vu, vides = (new Date(a, m, 1).getDay() + 6) % 7, nb = new Date(a, m + 1, 0).getDate(), ceJour = jourIso(auj.getFullYear(), auj.getMonth(), auj.getDate());
  const bouge = (n: number) => { const d = new Date(a, m + n, 1); setVu([d.getFullYear(), d.getMonth()]); };
  const txt = (x: Partial<Texte>) => styleTexte({ ...BASE, ...x }), { lineHeight: _l, ...ts } = styleTexte(T);
  const fleche = (n: number, d: string, nom: string) => <Pressable accessibilityRole="button" accessibilityLabel={nom} onPress={() => bouge(n)} style={{ width: 48, height: 48, alignItems: "center", justifyContent: "center" }}><Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={VARS["--a-pri"]} strokeWidth={2.5}><Path d={d} /></Svg></Pressable>;
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={p["aria-label"] ?? "Choisir une date"} onPress={() => setO(true)} style={[k.s as any, { justifyContent: "center" }, inj && !inj.item && inj.mt ? { marginTop: inj.mt } : null]}><Text allowFontScaling={false} numberOfLines={1} style={[ts, { fontSize: 16, color: val ? T.color : "#9ca3af" }]}>{val ? val.split("-").reverse().join("/") : "Choisir"}</Text></Pressable>
      <Modal transparent visible={o} animationType="slide" onRequestClose={() => setO(false)}>
        <Pressable accessible={false} style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(20,33,61,0.35)" }} onPress={() => setO(false)}>
          <Pressable accessible={false} style={{ backgroundColor: "#fff", borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16, paddingBottom: 16 + safe.bottom }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>{fleche(-1, "m15 18-6-6 6-6", "Mois précédent")}<Text allowFontScaling={false} style={txt({ size: 18, weight: 800 })}>{MOIS[m]} {a}</Text>{fleche(1, "m9 18 6-6-6-6", "Mois suivant")}</View>
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {["L", "M", "M", "J", "V", "S", "D"].map((x, i) => <Text key={i} allowFontScaling={false} style={[txt({ size: 13, weight: 700, color: VARS["--a-mute"], align: "center" }), { width: `${100 / 7}%` }]}>{x}</Text>)}
              {Array.from({ length: vides }, (_, i) => <View key={`v${i}`} style={{ width: `${100 / 7}%`, height: 46 }} />)}
              {Array.from({ length: nb }, (_, i) => { const v = jourIso(a, m, i + 1), on = v === val; return <Pressable key={v} accessibilityRole="button" accessibilityLabel={`${i + 1} ${MOIS[m]} ${a}`} accessibilityState={{ selected: on }} onPress={() => { setVal(v); setO(false); }} style={{ width: `${100 / 7}%`, height: 46, alignItems: "center", justifyContent: "center" }}><View style={{ width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: on ? VARS["--a-pri"] : v === ceJour ? VARS["--a-soft"] : "transparent" }}><Text allowFontScaling={false} style={txt({ size: 16, weight: on || v === ceJour ? 800 : 500, color: on ? "#ffffff" : VARS["--a-ink"] })}>{i + 1}</Text></View></Pressable>; })}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

function Choix({ p, k, T, list }: { p: any; k: Tw; T: Texte; list: any[] }) {
  const form = useContext(FormCtx), label = useContext(LabelCtx), id = useId1(), safe = useSafeAreaInsets();
  const opts = list.flatMap((e) => (tag(e) === "optgroup" ? plat((e as any).props.p.children) : [e])).filter((e) => tag(e) === "option" && !(e as any).props.p.disabled).map((e: any) => { const o = e.props.p, l = plat(o.children).join(""); return { v: String(o.value ?? l), l }; });
  const invite = list.find((e) => tag(e) === "option" && (e as any).props.p.disabled) as any;
  const [val, setVal] = useState(String(p.defaultValue ?? p.value ?? (invite ? "" : opts[0]?.v) ?? "")), [o, setO] = useState(false), cur = p.value != null ? String(p.value) : val;
  useEffect(() => { if (!form || !p.name) return; form.champs.set(id, () => [p.name, cur]); form.verifie.set(id, () => (p.required && !cur ? "Faites un choix dans la liste." : null)); return () => { form.champs.delete(id); form.verifie.delete(id); }; });
  useControle(form, p.name, () => cur, setVal);
  if (label) label.cible.current = () => setO(true);
  const { lineHeight: _l, ...ts } = styleTexte(T);
  return (
    <>
      <Pressable accessibilityRole="combobox" onPress={() => setO(true)} style={[k.s as any, { flexDirection: "row", alignItems: "center" }, typeof k.s.paddingLeft === "number" ? { paddingLeft: k.s.paddingLeft + 4 } : null]}><Text allowFontScaling={false} numberOfLines={1} style={[ts, { fontSize: 16 }, { flex: 1, textAlign: "left" }]}>{opts.find((x) => x.v === cur)?.l ?? (cur || (invite ? plat(invite.props.p.children).join("") : ""))}</Text><Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={T.color} strokeWidth={2}><Path d="m6 9 6 6 6-6" /></Svg></Pressable>
      <Modal transparent visible={o} animationType="slide" onRequestClose={() => setO(false)}>
        <Pressable accessible={false} style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(20,33,61,0.35)" }} onPress={() => setO(false)}>
          <ScrollView style={{ flexGrow: 0, maxHeight: "70%", backgroundColor: "#fff", borderTopLeftRadius: 24, borderTopRightRadius: 24 }} contentContainerStyle={{ padding: 16, paddingBottom: 16 + safe.bottom }}>
            {opts.map((x) => <Pressable key={x.v} accessibilityRole="menuitem" onPress={() => { setVal(x.v); p.onChange?.({ target: { value: x.v } }); setO(false); }} style={{ padding: 14, borderRadius: 16, backgroundColor: x.v === cur ? VARS["--a-soft"] : "transparent" }}><Text allowFontScaling={false} style={styleTexte({ ...BASE, weight: x.v === cur ? 800 : 500, color: x.v === cur ? VARS["--a-pri"]! : VARS["--a-ink"]! })}>{x.l}</Text></Pressable>)}
          </ScrollView>
        </Pressable>
      </Modal>
    </>
  );
}

// ───────── PCE Gestion ─────────
/** Liens vers les autres espaces (nettoyeur, client) : ils vivent dans l'application PCE. */
const HORS_GESTION = /^\/connexion/;

type Mesure = { pret: boolean; largeur: (i: number, n: number) => number | undefined; note: (i: number, w: number) => void };
const MesureCtx = createContext<Mesure | null>(null);
const PlaceCtx = createContext(0);
/** Zone qui défile de gauche à droite. */
function Large({ s, table, flex, children }: { s: any; table: boolean; flex: boolean; children: ReactNode }) {
  const [w, setW] = useState(0), dehors: any = {}, dedans: any = { minWidth: "100%" };
  for (const [k, v] of Object.entries(s)) (/^(padding|columnGap|rowGap|flexDirection|alignItems|justifyContent)/.test(k) ? dedans : dehors)[k] = v;
  if (!flex && !table) dedans.flexDirection = "column";
  return <View style={dehors} onLayout={(e) => setW(e.nativeEvent.layout.width)}><ScrollView horizontal showsHorizontalScrollIndicator={table} contentContainerStyle={dedans} keyboardShouldPersistTaps="handled"><PlaceCtx.Provider value={w}>{table ? <View style={{ minWidth: w || undefined }}>{children}</View> : children}</PlaceCtx.Provider></ScrollView></View>;
}
/** Tableau : chaque cellule se mesure, chaque colonne prend sa plus grande cellule, le reste de la place est partagé. */
function Tableau({ list, t, s }: { list: any[]; t: Texte; s: any }) {
  const place = useContext(PlaceCtx), vu = useRef<number[]>([]), [cols, setCols] = useState<number[] | null>(null), attente = useRef<any>(null);
  const { width: _w, minWidth, ...reste } = s;
  const note = (i: number, w: number) => {
    vu.current[i] = Math.max(vu.current[i] ?? 0, Math.ceil(w) + 1);
    clearTimeout(attente.current); attente.current = setTimeout(() => setCols(Array.from(vu.current, (x) => x ?? 0)), 40);
  };
  useEffect(() => () => clearTimeout(attente.current), []);
  // Nouvelles données : on mesure de nouveau.
  const avant = useRef(list), [tour, setTour] = useState(0);
  useEffect(() => { if (avant.current === list) return; avant.current = list; vu.current = []; setCols(null); setTour((n) => n + 1); }, [list]);
  const total = cols?.reduce((a, x) => a + x, 0) ?? 0, cible = Math.max(place, Number(minWidth) || 0), plus = cols && total < cible ? (cible - total) / cols.length : 0;
  const m: Mesure = { pret: !!cols, note, largeur: (i, n) => (cols ? cols.slice(i, i + n).reduce((a, x) => a + x + plus, 0) : undefined) };
  return <View style={[reste, { opacity: cols ? 1 : 0 }]}><MesureCtx.Provider value={m}><TexteCtx.Provider value={t}><InjCtx.Provider value={null}><Fragment key={tour}><Contenu list={list} k={lis("")} t={t} /></Fragment></InjCtx.Provider></TexteCtx.Provider></MesureCtx.Provider></View>;
}

/** Fenêtre de confirmation du site (<dialog>). */
const DialogueCtx = createContext<{ ferme: () => void } | null>(null);
function Dialogue({ p, r }: { p: any; r?: any }) {
  const [o, setO] = useState(false), safe = useSafeAreaInsets(), win = useWindowDimensions(), v = useMemo(() => ({ ferme: () => setO(false) }), []);
  useImperativeHandle(r, () => ({ showModal: () => setO(true), close: () => setO(false) }), []);
  return (
    <Modal transparent visible={o} animationType="fade" statusBarTranslucent onRequestClose={() => setO(false)}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "rgba(0,0,0,0.5)", paddingTop: safe.top, paddingBottom: safe.bottom }}>
        <ScrollView style={{ flexGrow: 0, width: Math.min(win.width * 0.92, 480), maxHeight: "92%", borderRadius: 16, backgroundColor: "#ffffff" }} keyboardShouldPersistTaps="handled">
          <DialogueCtx.Provider value={v}><InjCtx.Provider value={null}><DansTexte.Provider value={false}><TexteCtx.Provider value={BASE}><El tag="div" p={{ children: p.children }} /></TexteCtx.Provider></DansTexte.Provider></InjCtx.Provider></DialogueCtx.Provider>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}
/** Une date et une heure : deux cases côte à côte, envoyées ensemble comme le fait le site (2027-01-15T09:30). */
function DateHeure({ p, k, T, inj }: { p: any; k: Tw; T: Texte; inj: Inj | null }) {
  const form = useContext(FormCtx), id = useId1(), [d0, h0] = String(p.defaultValue ?? "").split("T"), part = useRef({ champs: new Map(), verifie: new Map(), elements: new Map() } as any).current;
  useEffect(() => {
    if (!form || !p.name) return;
    const lit = () => { const o = Object.fromEntries([...part.champs.values()].map((f: any) => f())); return o.d ? `${o.d}T${o.h}` : ""; };
    form.champs.set(id, () => [p.name, lit()]); form.verifie.set(id, () => (p.required && !lit() ? "Choisissez une date et une heure." : null));
    return () => { form.champs.delete(id); form.verifie.delete(id); };
  });
  const sous = useMemo<Form>(() => ({ ...part, envoie: () => undefined, occupe: false }), [part]);
  return (
    <View style={{ flexDirection: "row", columnGap: 8, ...(inj && !inj.item && inj.mt ? { marginTop: inj.mt } : {}) }}>
      <LabelCtx.Provider value={null}><FormCtx.Provider value={sous}>
        <View style={{ flex: 1.3 }}><ChampDate p={{ name: "d", defaultValue: d0 }} k={k} T={T} inj={null} /></View>
        <View style={{ flex: 1 }}><Choix p={{ name: "h", defaultValue: (h0 ?? "09:00").slice(0, 5) }} k={k} T={T} list={HEURES} /></View>
      </FormCtx.Provider></LabelCtx.Provider>
    </View>
  );
}
