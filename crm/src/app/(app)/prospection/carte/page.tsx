import Link from "next/link";
import { CalendarCheck, MapPin } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, Empty } from "@/components/crm/page-header";
import { Card } from "@/components/ui/card";
import { Tabs } from "@/components/ui/tabs";
import { SiteMap, type MapPin as Pin } from "@/components/crm/site-map";
import { geocode } from "@/lib/zone";
import { SEGMENT_LABEL, isSegment } from "@/lib/prospection";

export const dynamic = "force-dynamic";

type C = {
  id: string; name: string; status: string; segment: string | null; address: string | null; city: string | null; postal_code: string | null;
  lat: number | null; lng: number | null; geo_tried_at: string | null; appointment_at: string | null; appointment_place: string | null; next_call_at: string | null; last_call_outcome: string | null;
};
const VUES = [["tous", "Tous"], ["rdv", "Rendez-vous"], ["prospects", "Prospects"], ["clients", "Clients"]] as const;
const fmt = (iso: string) => new Date(iso).toLocaleString("fr-FR", { timeZone: "Europe/Paris", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const MAX_GEOCODE = 15;

export default async function CartePage({ searchParams }: { searchParams: { vue?: string } }) {
  const sb = createClient();
  const { data, error } = await sb.from("clients")
    .select("id, name, status, segment, address, city, postal_code, lat, lng, geo_tried_at, appointment_at, appointment_place, next_call_at, last_call_outcome")
    .in("status", ["prospect", "actif"]).eq("is_reserved", false).order("name");
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as unknown as C[];

  // Localise, à l'affichage, les fiches qui n'ont pas encore de position (quelques-unes à la fois, une seule tentative par fiche).
  const todo = rows.filter((c) => c.lat == null && !c.geo_tried_at && c.postal_code).slice(0, MAX_GEOCODE);
  await Promise.all(todo.map(async (c) => {
    const pt = await geocode({ address: c.address, postal_code: c.postal_code, city: c.city });
    await sb.from("clients").update({ lat: pt?.lat ?? null, lng: pt?.lng ?? null, geo_tried_at: new Date().toISOString() }).eq("id", c.id);
    if (pt) { c.lat = pt.lat; c.lng = pt.lng; }
  }));
  const pending = rows.filter((c) => c.lat == null && !c.geo_tried_at && c.postal_code).length;

  const now = Date.now();
  const hasRdv = (c: C) => !!c.appointment_at && new Date(c.appointment_at).getTime() >= now - 3_600_000;
  const closed = (c: C) => c.last_call_outcome === "pas_interesse" || c.last_call_outcome === "faux_numero";
  const vue = VUES.some(([k]) => k === searchParams.vue) ? searchParams.vue! : "tous";
  const shown = rows.filter((c) => {
    if (vue === "rdv") return hasRdv(c);
    if (vue === "prospects") return c.status === "prospect" && !closed(c);
    if (vue === "clients") return c.status === "actif";
    return c.status === "actif" || !closed(c) || hasRdv(c);
  });
  const located = shown.filter((c) => c.lat != null && c.lng != null);
  const pins: Pin[] = located.map((c) => ({
    lat: c.lat!, lng: c.lng!, title: c.name,
    sub: [hasRdv(c) ? `RDV ${fmt(c.appointment_at!)}` : c.next_call_at ? `Rappel ${fmt(c.next_call_at)}` : null, c.status === "actif" ? "Client" : c.segment && isSegment(c.segment) ? SEGMENT_LABEL[c.segment] : "Prospect", c.city].filter(Boolean).join(" · "),
    color: hasRdv(c) ? "red" : c.status === "actif" ? "green" : c.next_call_at ? "blue" : "orange", href: `/clients/${c.id}`
  }));
  const missing = shown.length - located.length;
  const rdvs = rows.filter(hasRdv).sort((a, b) => a.appointment_at!.localeCompare(b.appointment_at!));
  const tabs = VUES.map(([k, l]) => ({ href: `/prospection/carte?vue=${k}`, label: l, active: vue === k }));

  return (
    <>
      <PageHeader title="Carte de prospection" subtitle="Clients et prospects autour de vous : repérez les secteurs pour grouper vos rendez-vous."
        actions={<Link href="/prospection" className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-300 bg-card px-4 text-sm font-semibold hover:bg-secondary/60">Retour aux appels</Link>} />
      <Tabs items={tabs} />
      <div className="mb-3 flex flex-wrap gap-4 text-sm text-slate-600">
        <Legend c="#dc2626" t="RDV fixé" /><Legend c="#16a34a" t="Client actif" /><Legend c="#1d6fe0" t="Rappel prévu" /><Legend c="#f59e0b" t="Prospect" />
      </div>
      {located.length ? <SiteMap pins={pins} height={520} zoom={11} /> : <Card><Empty icon={MapPin}>Aucune fiche localisée pour cette vue.</Empty></Card>}
      {(missing > 0 || pending > 0) && (
        <p className="mt-3 text-sm text-slate-500">
          {missing > 0 && `${missing} fiche(s) sans adresse exploitable (code postal manquant ou introuvable) ne sont pas sur la carte. `}
          {pending > 0 && `${pending} autre(s) en cours de localisation : rechargez la page dans un instant.`}
        </p>
      )}
      {rdvs.length > 0 && (
        <Card className="mt-5 p-5">
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><CalendarCheck className="h-5 w-5 text-red-600" /> Rendez-vous à venir par secteur</h2>
          <ul className="divide-y text-sm">
            {rdvs.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
                <b className="w-44">{fmt(c.appointment_at!)}</b>
                <Link href={`/clients/${c.id}`} className="font-semibold text-primary hover:underline">{c.name}</Link>
                <span className="text-slate-500">{[c.appointment_place, c.city].filter(Boolean).join(" · ") || "Lieu à préciser"}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}

function Legend({ c, t }: { c: string; t: string }) {
  return <span className="inline-flex items-center gap-1.5"><span className="inline-block h-3 w-3 rounded-full" style={{ background: c }} />{t}</span>;
}
