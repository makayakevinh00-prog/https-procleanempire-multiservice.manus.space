/**
 * Les cartes du site sont écrites pour « leaflet » (navigateur). Ici, les mêmes ordres (poser un repère, un cercle, cadrer…) remplissent une petite liste
 * que carte.tsx dessine sur l'iPhone. Seules les fonctions utilisées par le site existent.
 */
export type Pos = [number, number];
type Options = Record<string, any>;
export class Forme {
  clic?: () => void; texte = ""; bulle = ""; fixe = false;
  constructor(public genre: "point" | "cercle" | "ligne" | "zone" | "groupe" | "rien", public pos: Pos[] = [], public o: Options = {}, public anneaux: Pos[][] = []) {}
  enfants: Forme[] = []; hote: Carte | Forme | null = null;
  addTo(h: Carte | Forme) { this.hote = h; h.enfants.push(this); this.prevenir(); return this; }
  prevenir() { this.hote?.prevenir(); }
  bindPopup(h: string) { this.bulle = h; return this; }
  bindTooltip(t: string, o?: Options) { this.texte = t; this.fixe = !!o?.permanent; return this; }
  on(_e: string, f: () => void) { this.clic = f; return this; }
  clearLayers() { this.enfants = []; this.prevenir(); return this; }
  bringToBack() { if (this.hote) { const l = this.hote.enfants; this.hote.enfants = [this, ...l.filter((x) => x !== this)]; this.prevenir(); } return this; }
  getBounds(): Pos[] { return this.anneaux.flat(); }
}
/** Ce que la zone de la page donne à L.map : l'écran s'y abonne. */
export type Zone = { carte: Carte | null; change?: () => void };
export class Carte {
  enfants: Forme[] = []; vue: { centre: Pos; zoom: number } | { cadre: Pos[]; max: number } = { centre: [48.86, 2.35], zoom: 10 }; n = 0;
  constructor(private zone: Zone) { zone.carte = this; }
  prevenir() { this.zone.change?.(); }
  setView(centre: Pos, zoom: number) { this.vue = { centre, zoom }; this.n++; this.prevenir(); return this; }
  fitBounds(cadre: Pos[], o?: { maxZoom?: number }) { if (cadre.length) { this.vue = { cadre, max: o?.maxZoom ?? 16 }; this.n++; this.prevenir(); } return this; }
  remove() { if (this.zone.carte === this) this.zone.carte = null; this.zone.change = undefined; }
}
const anneaux = (g: any): Pos[][] => {
  if (!g) return [];
  if (g.type === "FeatureCollection") return g.features.flatMap(anneaux);
  if (g.type === "Feature") return anneaux(g.geometry);
  const l: number[][][] = g.type === "Polygon" ? g.coordinates : g.type === "MultiPolygon" ? g.coordinates.flat() : [];
  // Un contour de département compte des milliers de points : un sur n suffit à cette taille.
  return l.map((a) => { const pas = Math.max(1, Math.floor(a.length / 250)); return a.filter((_, i) => i % pas === 0).map(([x, y]) => [y!, x!] as Pos); });
};
const L = {
  map: (z: Zone, _o?: Options) => new Carte(z), tileLayer: (_u: string, _o?: Options) => new Forme("rien"), canvas: (_o?: Options) => ({}), layerGroup: () => new Forme("groupe"),
  divIcon: ({ html = "", iconSize }: Options) => ({ couleur: /background:\s*(#[0-9a-f]+)/i.exec(html)?.[1] ?? "#004aad", taille: iconSize?.[0] ?? 20 }),
  marker: (p: Pos, { icon }: Options = {}) => new Forme("point", [p], { radius: (icon?.taille ?? 20) / 2, color: "#ffffff", weight: 3, fillColor: icon?.couleur ?? "#004aad", fillOpacity: 1 }),
  circleMarker: (p: Pos, o: Options) => new Forme("point", [p], o), circle: (p: Pos, o: Options) => new Forme("cercle", [p], o), polyline: (p: Pos[], o: Options) => new Forme("ligne", p, o),
  geoJSON: (g: unknown, o: Options = {}) => new Forme("zone", [], o.style ?? {}, anneaux(g))
};
export default L;
