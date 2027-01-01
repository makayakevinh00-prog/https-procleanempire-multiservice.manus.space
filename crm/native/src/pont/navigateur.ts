import { Camera } from "expo-camera";
import * as Haptics from "expo-haptics";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { piece } from "./piece";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import * as Location from "expo-location";
import * as Notifications from "expo-notifications";
import { AccessibilityInfo, AppState, Dimensions, PixelRatio, Platform } from "react-native";
import { coffre, jar } from "./coffre";
import { Formulaire } from "./formulaire";
import { ecranCourant, SITE, va } from "./ecran";
import { GESTION } from "./theme";

/**
 * Ce que les écrans du site attendent d'un navigateur (position, vibration, écran allumé, petites mémoires, images),
 * rendu ici par les fonctions de l'iPhone. Installé une seule fois, avant le premier écran.
 */
const g = globalThis as any;
const web = Platform.OS === "web";
Notifications.setNotificationHandler?.({ handleNotification: async () => ({ shouldPlaySound: true, shouldSetBadge: true, shouldShowBanner: true, shouldShowList: true }) });

export type Image1 = { uri: string; width?: number; height?: number; type?: string; name?: string; images?: Image1[] };
/** Fichier image du téléphone, avec le peu de fonctions que le site utilise. */
class Fichier {
  type = "image/jpeg"; name = "image.jpg"; size = 0;
  constructor(public uri: string, public base64?: string) {}
  async arrayBuffer() { const bin = atob(this.base64 ?? ""); return Uint8Array.from(bin, (c) => c.charCodeAt(0)).buffer; }
}
/** Dessine une image (recadrée, réduite) comme le fait le canevas du navigateur. */
class Canevas {
  width = 0; height = 0; private src: any = null; private cut: number[] | null = null;
  getContext() { return { drawImage: (src: any, ...a: number[]) => { this.src = src; this.cut = a.length === 8 ? a : null; } }; }
  toBlob(cb: (b: Fichier | null) => void, _t?: string, q = 0.7) {
    const uri = this.src?.uri; if (!uri) return cb(null);
    void (async () => {
      const m = ImageManipulator.manipulate(uri);
      if (this.cut) m.crop({ originX: Math.round(this.cut[0]!), originY: Math.round(this.cut[1]!), width: Math.round(this.cut[2]!), height: Math.round(this.cut[3]!) });
      const o = await (await m.resize({ width: this.width, height: this.height }).renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: q, base64: true });
      cb(new Fichier(o.uri, o.base64));
    })().catch(() => cb(null));
  }
}
const mesure = async (uri: string) => { const i = await ImageManipulator.manipulate(uri).renderAsync(); return { width: i.width, height: i.height }; };
/** Film du téléphone : ici, une suite d'images prises par la caméra de l'application ; « aller à la 3e seconde » donne l'image de ce moment. */
class Film {
  style = {}; muted = true; duration = 0; videoWidth = 0; videoHeight = 0; uri = ""; private l: Image1[] = [];
  onloadeddata?: () => void; onloadedmetadata?: () => void; onseeked?: () => void; onerror?: () => void;
  setAttribute() {} removeAttribute() { this.l = []; } remove() {}
  set src(u: string) { this.l = films.get(u) ?? []; }
  load() { if (!this.l.length) return; setTimeout(() => { this.duration = this.l.length; this.pose(0); this.onloadeddata?.(); }, 0); }
  private pose(i: number) { const f = this.l[Math.max(0, Math.min(this.l.length - 1, i))]!; this.uri = f.uri; this.videoWidth = f.width ?? 1080; this.videoHeight = f.height ?? 1920; }
  set currentTime(t: number) { this.pose(Math.floor(t)); setTimeout(() => this.onseeked?.(), 0); }
}
const films = new Map<string, Image1[]>();
/** Champs cachés que le site remplit lui-même (position GPS). */
export const champs: Record<string, { value: string }> = {};

export function installe() {
  if (g.__pont) return; g.__pont = true; delais();
  if (web) { g.__ls = g.localStorage; return installeWeb(); }
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  try { require("expo-sqlite/localStorage/install"); g.__simple = g.localStorage; } catch { /* mémoire simple indisponible */ }
  Object.defineProperty(g, "localStorage", { value: coffre, configurable: true, writable: true });

  const nav = g.navigator ?? (g.navigator = {});
  const ajoute = (o: any, k: string, v: any) => { try { Object.defineProperty(o, k, { value: v, configurable: true, writable: true }); } catch { o[k] = v; } };
  ajoute(nav, "userAgent", "PCE iPhone");
  ajoute(nav, "vibrate", (p: number | number[]) => { void (Array.isArray(p) ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success) : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)).catch(() => undefined); return true; });
  const pos = (l: Location.LocationObject) => ({ coords: { latitude: l.coords.latitude, longitude: l.coords.longitude, accuracy: l.coords.accuracy ?? 999 } });
  const refus = { code: 1, PERMISSION_DENIED: 1, message: "refus" };
  const droit = async () => (await Location.requestForegroundPermissionsAsync()).granted;
  const suivis = new Map<number, { stop: boolean; sub?: Location.LocationSubscription }>(); let n = 0;
  ajoute(nav, "geolocation", {
    getCurrentPosition: (ok: any, ko?: any) => { void (async () => { if (!(await droit())) return ko?.(refus); ok(pos(await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }))); })().catch(() => ko?.({ code: 2, PERMISSION_DENIED: 1 })); },
    watchPosition: (ok: any, ko?: any) => { const id = ++n, s: { stop: boolean; sub?: Location.LocationSubscription } = { stop: false }; suivis.set(id, s); void (async () => { if (!(await droit())) return ko?.(refus); const sub = await Location.watchPositionAsync({ accuracy: Location.Accuracy.High, timeInterval: 10_000, distanceInterval: 0 }, (l) => ok(pos(l))); if (s.stop) sub.remove(); else s.sub = sub; })().catch(() => ko?.({ code: 2, PERMISSION_DENIED: 1 })); return id; },
    clearWatch: (id: number) => { const s = suivis.get(id); if (s) { s.stop = true; s.sub?.remove(); suivis.delete(id); } }
  });
  const etat = (p: { granted: boolean; canAskAgain: boolean }) => ({ state: p.granted ? "granted" : p.canAskAgain ? "prompt" : "denied" });
  ajoute(nav, "permissions", { query: async ({ name }: { name: string }) => etat(name === "camera" ? await Camera.getCameraPermissionsAsync() : await Location.getForegroundPermissionsAsync()) });
  ajoute(nav, "mediaDevices", { getUserMedia: async () => { if (!(await Camera.requestCameraPermissionsAsync()).granted) throw new Error("refus"); return { getTracks: () => [] }; } });
  ajoute(nav, "wakeLock", { request: async () => { await activateKeepAwakeAsync("trajet"); return { release: async () => deactivateKeepAwake("trajet") }; } });

  const ecoute = new Map<any, any>();
  ajoute(g, "document", {
    get visibilityState() { return AppState.currentState === "active" ? "visible" : "hidden"; },
    addEventListener: (e: string, f: () => void) => { if (e === "visibilitychange") ecoute.set(f, AppState.addEventListener("change", f)); },
    removeEventListener: (_e: string, f: () => void) => { ecoute.get(f)?.remove(); ecoute.delete(f); },
    getElementById: (id: string) => champs[id] ?? null,
    set cookie(v: string) { const m = /^([^=]+)=([^;]*)/.exec(v); if (m) jar.set(m[1]!, m[2]!); },
    body: { appendChild() {} }, querySelector: () => null, querySelectorAll: () => [],
    documentElement: { dataset: {}, style: { setProperty() {}, removeProperty() {} }, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, addEventListener() {}, removeEventListener() {} },
    createElement: (t: string) => (t === "video" ? new Film() : new Canevas())
  });
  ajoute(g, "location", { replace: (u: string) => va(u, true), get href() { return SITE + (ecranCourant()?.path ?? ""); }, set href(u: string) { va(u); } });
  ajoute(g, "scrollTo", (o: { top?: number } | number, y?: number) => ecranCourant()?.scrollTo(typeof o === "number" ? y ?? 0 : o.top ?? 0));
  g.print = imprime;
  // Réglage « Réduire les animations » de l'iPhone, demandé par les chiffres animés ; toute autre question répond non.
  let calme = false;
  void AccessibilityInfo.isReduceMotionEnabled().then((v) => { calme = v; }).catch(() => undefined);
  AccessibilityInfo.addEventListener("reduceMotionChanged", (v) => { calme = v; });
  ajoute(g, "matchMedia", (q: string) => ({ media: q, get matches() { return /prefers-reduced-motion/.test(q) && calme; }, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
  // Messages entre deux morceaux d'une page (window.dispatchEvent) ; le clavier et la souris n'existent pas ici.
  const avis = new Map<string, Set<(e: any) => void>>();
  ajoute(g, "addEventListener", (t: string, f: (e: any) => void) => { if (!avis.has(t)) avis.set(t, new Set()); avis.get(t)!.add(f); });
  ajoute(g, "removeEventListener", (t: string, f: (e: any) => void) => { avis.get(t)?.delete(f); });
  ajoute(g, "dispatchEvent", (e: { type: string }) => { avis.get(e.type)?.forEach((f) => f(e)); return true; });
  if (!g.Event) ajoute(g, "Event", class { constructor(public type: string) {} });
  for (const [k, lit] of [["innerWidth", () => Dimensions.get("window").width], ["innerHeight", () => Dimensions.get("window").height], ["devicePixelRatio", () => PixelRatio.get()]] as const) { try { Object.defineProperty(g, k, { get: lit, configurable: true }); } catch { /* déjà fourni */ } }
  // Images : adresse d'un fichier, lecture, conversion.
  g.URL.createObjectURL = (f: Image1) => { if (f.images) films.set(f.uri, f.images); return f.uri; };
  g.URL.revokeObjectURL = (u: string) => { films.delete(u); };
  g.createImageBitmap = async (f: Image1) => ({ uri: f.uri, ...(f.width ? { width: f.width, height: f.height } : await mesure(f.uri)) });
  g.Image = class { onload?: () => void; onerror?: () => void; uri = ""; naturalWidth = 0; naturalHeight = 0; set src(u: string) { this.uri = u; mesure(u).then((d) => { this.naturalWidth = d.width; this.naturalHeight = d.height; this.onload?.(); }, () => this.onerror?.()); } };
  const FD = g.FormData;
  g.FormData = class extends FD { append(k: string, v: any, name?: string) { super.append(k, v && typeof v === "object" && v.uri ? piece(v, name) : v); } set(k: string, v: any, name?: string) { this.append(k, v, name); } };
  adresses();
}
/** Imprimer ou enregistrer en PDF : la page s'ouvre dans le navigateur intégré, dont le bouton Partager imprime et enregistre. */
export function imprime() { const p = ecranCourant()?.path; if (p) void import("expo-web-browser").then((w) => w.openBrowserAsync(SITE + p)).catch(() => undefined); }
/** Délai maximal d'un appel : absent de certains moteurs de téléphone. */
function delais() { const A = g.AbortSignal; if (A && !A.timeout) A.timeout = (ms: number) => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; }; }
/** Le site appelle « /api/… » : ici, l'adresse complète est ajoutée. */
function adresses() {
  const f = g.fetch, libre = "/api/entreprises?q=", porte = () => require("./actions") as { entreprises: (q: string) => Promise<Response>; envoie: (p: string, fd: Formulaire) => Promise<Response> }; // eslint-disable-line @typescript-eslint/no-require-imports
  if (GESTION) g.FormData = Formulaire;
  g.fetch = (u: any, o?: any) => {
    if (GESTION && typeof u === "string" && u.startsWith("/api/")) {
      if (u.startsWith(libre)) return porte().entreprises(decodeURIComponent(u.slice(libre.length)));
      if (o?.body instanceof Formulaire) return porte().envoie(u, o.body);
    }
    return f(typeof u === "string" && u.startsWith("/") ? SITE + u : u, o);
  };
}
/** Aperçu dans un navigateur (vérifications) : seules les adresses et les mémoires changent. */
function installeWeb() { adresses(); }
