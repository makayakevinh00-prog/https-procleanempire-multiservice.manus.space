import { useImperativeHandle, useMemo, useReducer, useRef, useState, type Ref } from "react";
import { Image, PanResponder, Pressable, useWindowDimensions, View } from "react-native";
import Svg, { Circle, Polygon, Polyline, Text as Ecrit } from "react-native-svg";
import { Appui, C, T } from "../../natif/kit";
import { va } from "../ecran";
import type { Forme, Pos, Zone } from "./leaflet";

/** Carte du CRM sur l'iPhone : fond OpenStreetMap (comme le site), repères, cercles et contours. Glisser pour se déplacer, pincer ou + / − pour zoomer, toucher pour lire. */
const T256 = 256, borne = (z: number) => Math.max(5, Math.min(18, z));
const px = ([la, lo]: Pos, z: number) => { const n = T256 * 2 ** z, s = Math.sin((Math.max(-85, Math.min(85, la)) * Math.PI) / 180); return { x: ((lo + 180) / 360) * n, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n }; };
const geo = (x: number, y: number, z: number): Pos => { const n = T256 * 2 ** z; return [(Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI, (x / n) * 360 - 180]; };
const metres = (la: number, z: number) => (156543.03 * Math.cos((la * Math.PI) / 180)) / 2 ** z;
const plat = (l: Forme[]): Forme[] => l.flatMap((f) => (f.genre === "groupe" ? plat(f.enfants) : f.genre === "rien" ? [] : [f]));
const clair = (t: string) => t.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&").trim();
function dedans(x: number, y: number, l: { x: number; y: number }[]) { let d = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const a = l[i]!, b = l[j]!; if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) d = !d; } return d; }

export function CarteVue({ r, nom, style }: { r?: Ref<Zone>; nom?: string; style?: any }) {
  const haut = useWindowDimensions().height, [, redessine] = useReducer((n: number) => n + 1, 0), [t, setT] = useState({ w: 0, h: 0 }), zone = useRef<Zone>({ carte: null, change: redessine }).current;
  const v = useRef<{ c: Pos; z: number; n: number }>({ c: [48.86, 2.35], z: 10, n: -1 }).current, [lu, setLu] = useState<Forme | null>(null);
  zone.change = redessine; useImperativeHandle(r, () => zone, [zone]);
  const carte = zone.carte;
  if (carte && t.w && v.n !== carte.n) {
    v.n = carte.n;
    if ("zoom" in carte.vue) { v.c = carte.vue.centre; v.z = borne(Math.round(carte.vue.zoom)); }
    else {
      const l = carte.vue.cadre, la = l.map((p) => p[0]), lo = l.map((p) => p[1]), a: Pos = [Math.min(...la), Math.min(...lo)], b: Pos = [Math.max(...la), Math.max(...lo)];
      let z = borne(carte.vue.max); while (z > 5) { const p = px(a, z), q = px(b, z); if (Math.abs(p.x - q.x) < t.w - 50 && Math.abs(p.y - q.y) < t.h - 50) break; z--; }
      v.z = z; v.c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    }
  }
  const coin = (() => { const m = px(v.c, v.z); return { x: m.x - t.w / 2, y: m.y - t.h / 2 }; })();
  const la = (p: Pos) => { const q = px(p, v.z); return { x: q.x - coin.x, y: q.y - coin.y }; };
  const formes = plat(carte?.enfants ?? []), etat = useRef({ formes, la, coin, t }); etat.current = { formes, la, coin, t };
  const zoome = (d: number) => { v.z = borne(v.z + d); redessine(); };
  const gestes = useMemo(() => {
    let depart = { x: 0, y: 0 }, ecart = 0, pince = 0, bouge = false;
    const loin = (e: any) => { const [a, b] = e.nativeEvent.touches; return a && b ? Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) : 0; };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => { depart = px(v.c, v.z); ecart = 0; pince = 1; bouge = false; },
      onPanResponderMove: (e, g) => {
        const d = loin(e); if (d) { if (!ecart) ecart = d; pince = d / ecart; bouge = true; return; }
        if (ecart || Math.hypot(g.dx, g.dy) < 6) return;
        bouge = true; v.c = geo(depart.x - g.dx, depart.y - g.dy, v.z); redessine();
      },
      onPanResponderRelease: (e) => {
        if (ecart) { const d = Math.round(Math.log2(pince)); if (d) zoome(d); return; }
        if (bouge) return;
        const { locationX: x, locationY: y } = e.nativeEvent, { formes: l, la: ou, coin: k } = etat.current;
        let pres: Forme | null = null, d = 26;
        for (const f of l) if (f.genre === "point") { const p = ou(f.pos[0]!), e2 = Math.hypot(p.x - x, p.y - y); if (e2 <= d) { d = e2; pres = f; } }
        pres ??= [...l].reverse().find((f) => f.bulle && f.genre === "cercle" && (() => { const p = ou(f.pos[0]!); return Math.hypot(p.x - x, p.y - y) < f.o.radius / metres(f.pos[0]![0], v.z); })()) ?? l.find((f) => f.genre === "zone" && f.clic && f.anneaux.some((a) => dedans(x + k.x, y + k.y, a.map((p) => px(p, v.z))))) ?? null;
        setLu(pres?.bulle ? pres : null); pres?.clic?.();
      }
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const tuiles: { k: string; x: number; y: number; u: string }[] = [];
  if (t.w && carte) for (let i = Math.floor(coin.x / T256); i * T256 < coin.x + t.w; i++) for (let j = Math.max(0, Math.floor(coin.y / T256)); j * T256 < coin.y + t.h; j++) tuiles.push({ k: `${v.z}/${i}/${j}`, x: i * T256 - coin.x, y: j * T256 - coin.y, u: `https://tile.openstreetmap.org/${v.z}/${i}/${j}.png` });
  const visible = (p: { x: number; y: number }, m = 30) => p.x > -m && p.y > -m && p.x < t.w + m && p.y < t.h + m;
  const points = formes.filter((f) => f.genre === "point").map((f) => ({ f, p: la(f.pos[0]!) })).filter(({ p }) => visible(p)).slice(-1200);
  const trait = (o: any) => ({ stroke: o.color, strokeWidth: o.weight ?? 1, strokeDasharray: o.dashArray, strokeOpacity: o.opacity ?? 1, fill: o.fillColor ?? "none", fillOpacity: o.fillOpacity ?? 0 });
  const [titre, ...lignes] = (lu?.bulle ?? "").split(/<br\s*\/?>/), lien = /href="([^"]+)"/.exec(lu?.bulle ?? "")?.[1]?.replace(/&amp;/g, "&");
  const bouton = (s: string, d: number) => <Pressable accessibilityRole="button" accessibilityLabel={d > 0 ? "Zoomer" : "Dézoomer"} onPress={() => zoome(d)} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.95)", alignItems: "center", justifyContent: "center" }}><T s={24} w={600} c={C.roi}>{s}</T></Pressable>;
  return (
    <View style={[style, typeof style?.height === "number" ? { height: Math.min(style.height, Math.round(haut * 0.52)) } : null, { overflow: "hidden", backgroundColor: "#e8edf5" }]} onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; if (w !== t.w || h !== t.h) setT({ w, h }); }}>
      <View accessible accessibilityLabel={nom} {...gestes.panHandlers} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}>
        <View pointerEvents="none" style={{ flex: 1 }}>
          {tuiles.map((x) => <Image key={x.k} source={{ uri: x.u }} style={{ position: "absolute", left: x.x, top: x.y, width: T256 + 0.5, height: T256 + 0.5 }} />)}
          {t.w > 0 && <Svg width={t.w} height={t.h} style={{ position: "absolute", top: 0, left: 0 }}>
            {formes.map((f, i) => f.genre === "zone" ? f.anneaux.map((a, j) => <Polygon key={`${i}-${j}`} points={a.map((p) => { const q = la(p); return `${q.x.toFixed(1)},${q.y.toFixed(1)}`; }).join(" ")} {...trait(f.o)} />)
              : f.genre === "cercle" ? (() => { const p = la(f.pos[0]!); return <Circle key={i} cx={p.x} cy={p.y} r={f.o.radius / metres(f.pos[0]![0], v.z)} {...trait(f.o)} />; })()
              : f.genre === "ligne" ? <Polyline key={i} points={f.pos.map((p) => { const q = la(p); return `${q.x},${q.y}`; }).join(" ")} {...trait({ ...f.o, fillColor: "none" })} /> : null)}
            {points.map(({ f, p }, i) => <Circle key={`p${i}`} cx={p.x} cy={p.y} r={f.o.radius} {...trait(f.o)} />)}
            {points.filter(({ f }) => f.fixe && f.texte).map(({ f, p }, i) => <Ecrit key={`t${i}`} x={p.x} y={p.y - 14} fontSize={12} fontWeight="700" fill={C.encre} stroke="#ffffff" strokeWidth={0.4} textAnchor="middle">{f.texte.slice(0, 22)}</Ecrit>)}
          </Svg>}
        </View>
      </View>
      <View style={{ position: "absolute", right: 10, top: 10, gap: 8 }}>{bouton("+", 1)}{bouton("−", -1)}</View>
      <View pointerEvents="none" style={{ position: "absolute", right: 0, bottom: 0, backgroundColor: "rgba(255,255,255,0.8)", paddingHorizontal: 5 }}><T s={10} c="#475467">© OpenStreetMap</T></View>
      {lu && <View style={{ position: "absolute", left: 10, right: 10, bottom: 20, backgroundColor: "#fff", borderRadius: 16, padding: 13, gap: 3 }}>
        <View style={{ flexDirection: "row", gap: 8 }}><T s={15} w={700} style={{ flex: 1 }}>{clair(titre ?? "")}</T><Pressable accessibilityRole="button" accessibilityLabel="Fermer" hitSlop={14} onPress={() => setLu(null)}><T s={17} c="#667085">✕</T></Pressable></View>
        {lignes.filter((l) => !/<a /.test(l)).map((l, i) => <T key={i} s={13} c="#475467">{clair(l)}</T>)}
        {lien && <Appui role="link" onPress={() => va(lien)} style={{ minHeight: 44, justifyContent: "center" }}><T s={15} w={700} c={C.roi}>{/google\.com\/maps/.test(lien) ? "Itinéraire" : "Ouvrir la fiche"}</T></Appui>}
      </View>}
    </View>
  );
}
