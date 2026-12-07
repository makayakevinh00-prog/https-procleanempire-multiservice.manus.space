import { cleanerZoneAction } from "@/app/actions/nettoyeur";
import { eur } from "@/lib/cleaner-ui";

export type CityZone = { postal_code: string; city: string | null; open_jobs: number; listings: number; avg_amount: number | null; km: number | null; lat?: number | null; lng?: number | null };

const W = 320, H = 220, PAD = 34;

/** Carte des villes : une bulle par ville, plus grosse et plus chaude là où il y a le plus de ménages. Placement à partir des coordonnées (pas de fond de carte : léger, lisible hors réseau). */
export function CityMap({ token, zones }: { token: string; zones: CityZone[] }) {
  const pts = zones.filter((z) => z.lat != null && z.lng != null) as (CityZone & { lat: number; lng: number })[];
  const maxJobs = Math.max(1, ...zones.map((z) => z.open_jobs));
  let svg: React.ReactNode = null;
  if (pts.length >= 2) {
    const lats = pts.map((p) => p.lat), lngs = pts.map((p) => p.lng);
    const minLat = Math.min(...lats), maxLat = Math.max(...lats), minLng = Math.min(...lngs), maxLng = Math.max(...lngs);
    const cos = Math.cos(((minLat + maxLat) / 2) * Math.PI / 180);
    const spanX = Math.max((maxLng - minLng) * cos, 0.02), spanY = Math.max(maxLat - minLat, 0.02);
    const k = Math.min((W - 2 * PAD) / spanX, (H - 2 * PAD) / spanY);
    const ox = (W - spanX * k) / 2, oy = (H - spanY * k) / 2;
    svg = (
      <svg viewBox={`0 0 ${W} ${H}`} className="mb-3 w-full rounded-3xl bg-[var(--a-card)]" role="img" aria-label="Carte des villes où il y a de la demande">
        {pts.map((p) => {
          const x = ox + (p.lng - minLng) * cos * k, y = oy + (maxLat - p.lat) * k;
          const r = 9 + (p.open_jobs / maxJobs) * 14;
          const hot = p.open_jobs >= 3, warm = p.open_jobs >= 1;
          return (
            <g key={p.postal_code}>
              <circle cx={x} cy={y} r={r + 5} fill={hot ? "var(--a-bad)" : warm ? "var(--a-warn)" : "var(--a-pri)"} opacity={0.18} />
              <circle cx={x} cy={y} r={r} fill={hot ? "var(--a-bad)" : warm ? "var(--a-warn)" : "var(--a-pri)"} />
              <text x={x} y={y + 4} textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff">{p.open_jobs}</text>
              <text x={x} y={Math.min(y + r + 13, H - 4)} textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--a-mute)">{(p.city ?? p.postal_code).slice(0, 14)}</text>
            </g>
          );
        })}
      </svg>
    );
  }
  return (
    <section>
      {svg}
      {!zones.length ? (
        <p className="rounded-3xl bg-[var(--a-card)] p-5 text-[15px] text-[var(--a-mute)]">Les villes avec de la demande apparaissent ici dès que des réservations sont enregistrées.</p>
      ) : (
        <div className="space-y-2">
          {zones.map((z) => (
            <div key={z.postal_code} className="flex items-center gap-3 rounded-2xl bg-[var(--a-card)] p-3">
              <div className="min-w-0 flex-1">
                <div className="truncate text-[16px] font-extrabold">{z.city ?? z.postal_code} <span className="font-semibold text-[var(--a-mute)]">{z.postal_code}</span></div>
                <div className="text-[13px] text-[var(--a-mute)]">{z.open_jobs} ménage{z.open_jobs > 1 ? "s" : ""}{z.avg_amount ? ` · ${eur(z.avg_amount)} en moyenne` : ""}{z.km != null ? ` · à ${String(z.km).replace(".", ",")} km` : ""}</div>
              </div>
              <form action={cleanerZoneAction.bind(null, token, z.postal_code, z.city ?? z.postal_code)}><button className="rounded-xl border border-[var(--a-pri)] px-3 py-2 text-[13px] font-extrabold text-[var(--a-pri)]">Y aller</button></form>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
