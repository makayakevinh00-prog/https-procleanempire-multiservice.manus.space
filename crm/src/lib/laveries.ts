import "server-only";

export type Laundromat = { name: string; address: string | null; hours: string | null; km: number; kind: string };

const km = (a: [number, number], b: [number, number]) => {
  const r = Math.PI / 180, dLat = (b[0] - a[0]) * r, dLng = (b[1] - a[1]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
};

/** Laveries, blanchisseries et pressings autour d'un point (données OpenStreetMap, © contributeurs OpenStreetMap). Jamais bloquant : liste vide si le service ne répond pas. */
export async function nearbyLaundries(lat: number, lng: number, radius = 3000): Promise<Laundromat[]> {
  const q = `[out:json][timeout:8];(node["shop"~"^(laundry|dry_cleaning)$"](around:${radius},${lat},${lng});node["amenity"="laundry"](around:${radius},${lat},${lng});way["shop"~"^(laundry|dry_cleaning)$"](around:${radius},${lat},${lng}););out center 25;`;
  try {
    const res = await fetch("https://overpass-api.de/api/interpreter", { method: "POST", body: `data=${encodeURIComponent(q)}`, headers: { "content-type": "application/x-www-form-urlencoded" }, signal: AbortSignal.timeout(7000), cache: "no-store" });
    if (!res.ok) return [];
    const els = ((await res.json()) as { elements?: any[] }).elements ?? [];
    const out: Laundromat[] = [];
    for (const e of els) {
      const p: [number, number] | null = e.lat != null ? [e.lat, e.lon] : e.center ? [e.center.lat, e.center.lon] : null;
      if (!p) continue;
      const t = e.tags ?? {}, street = [t["addr:housenumber"], t["addr:street"]].filter(Boolean).join(" "), place = [t["addr:postcode"], t["addr:city"]].filter(Boolean).join(" ");
      const kind = t.shop === "dry_cleaning" ? "Pressing" : t["self_service"] === "yes" || t.amenity === "laundry" ? "Laverie en libre-service" : "Blanchisserie";
      out.push({ name: String(t.name ?? kind).slice(0, 80), address: [street, place].filter(Boolean).join(", ") || null, hours: t.opening_hours ? String(t.opening_hours).slice(0, 120) : null, km: Math.round(km([lat, lng], p) * 10) / 10, kind });
    }
    return out.sort((a, b) => a.km - b.km).slice(0, 5);
  } catch { return []; }
}
