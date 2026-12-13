import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getSettings } from "@/lib/data";
import type { ReportData, ReportPhoto } from "../pdf-next/report";

export const REPORT_MAX_PHOTOS = 24;
const dateLong = (d: string) => { const t = new Date(`${d.slice(0, 10)}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }); return t.charAt(0).toUpperCase() + t.slice(1); };
const slug = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "intervention";

/** Photo stockée en base (bytea renvoyé en « \x… ») → image intégrable au PDF. Le WebP n'est pas lisible par le moteur PDF : il est ignoré. */
function toSrc(row: { data: unknown; content_type: string }): string | null {
  if (row.content_type !== "image/jpeg" && row.content_type !== "image/png") return null;
  const hex = String(row.data);
  return `data:${row.content_type};base64,${Buffer.from(hex.startsWith("\\x") ? hex.slice(2) : hex, "hex").toString("base64")}`;
}

/** Regroupe les points de contrôle cochés par pièce, dans l'ordre de la check-list. */
export function reportZones(checklist: { label: string; done: boolean; room?: string | null }[]): ReportData["zones"] {
  const out: ReportData["zones"] = [];
  for (const c of checklist) {
    if (!c.done || !c.label?.trim()) continue;
    const name = (c.room ?? "").trim();
    const z = out.find((x) => x.name === name) ?? (out.push({ name, items: [] }), out[out.length - 1]);
    z.items.push(c.label.trim());
  }
  return out;
}

/**
 * Compte rendu d'une intervention : travaux cochés dans la check-list + photos (après, puis avant ; jamais les photos d'anomalie).
 * Renvoie null si l'intervention n'existe pas, et `photos: 0` si aucune photo n'est exploitable (le PDF n'est alors pas produit).
 */
export async function buildReportPdf(id: string, note?: string | null): Promise<{ bytes: Uint8Array; filename: string; photos: number; clientId: string; title: string; dateLabel: string } | null> {
  const sb = createClient();
  const { data: m } = await sb.from("interventions").select("id, title, scheduled_date, site_address, checklist, client_id, clients(name, address, postal_code, city), sites(name, address, city)").eq("id", id).maybeSingle();
  if (!m) return null;
  const { data: rows } = await sb.from("mission_photos").select("kind, content_type, data, caption, taken_at").eq("intervention_id", id).in("kind", ["apres", "avant"]).order("taken_at").limit(REPORT_MAX_PHOTOS * 2);
  const pick = (kind: string): ReportPhoto[] => (rows ?? []).filter((r: any) => r.kind === kind).map((r: any) => ({ src: toSrc(r), caption: r.caption ?? null })).filter((p): p is ReportPhoto => !!p.src);
  const after = pick("apres").slice(0, REPORT_MAX_PHOTOS);
  const before = pick("avant").slice(0, Math.max(0, REPORT_MAX_PHOTOS - after.length));
  const photos = after.length + before.length;
  const c: any = m.clients, s: any = m.sites;
  const dateLabel = dateLong(String(m.scheduled_date));
  const base = { photos, clientId: m.client_id as string, title: m.title as string, dateLabel, filename: `Compte-rendu-${slug(c?.name ?? "")}-${String(m.scheduled_date).slice(0, 10)}.pdf` };
  if (!photos) return { ...base, bytes: new Uint8Array() };
  const d: ReportData = {
    ref: new Date(`${String(m.scheduled_date).slice(0, 10)}T12:00:00`).toLocaleDateString("fr-FR"),
    title: m.title as string, dateLabel,
    place: [s?.name, s?.address ?? m.site_address, s?.city].filter(Boolean).join(", "),
    clientName: c?.name ?? "", clientLines: [[c?.address, [c?.postal_code, c?.city].filter(Boolean).join(" ")].filter(Boolean).join(", ")].filter(Boolean),
    zones: reportZones((m.checklist ?? []) as any[]),
    groups: [{ title: "Après l'intervention", photos: after }, { title: "Avant l'intervention", photos: before }],
    note: note?.trim() || null
  };
  const { renderReportPdf } = await import("../pdf-next/render");
  return { ...base, bytes: await renderReportPdf(d, await getSettings(sb)) };
}
