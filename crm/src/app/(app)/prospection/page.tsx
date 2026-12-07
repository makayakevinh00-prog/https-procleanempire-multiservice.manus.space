import Link from "next/link";
import { AlarmClock, CalendarCheck, CalendarClock, ChevronDown, Mail, MapPin, Phone, PhoneOff, Plus, UserPlus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, Empty } from "@/components/crm/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Stat } from "@/components/ui/stat";
import { Tabs } from "@/components/ui/tabs";
import { Field, Input, Select } from "@/components/ui/form";
import { ProspectFilters } from "@/components/crm/prospect-filters";
import { addProspectAction, logCallAction, setProspectStageAction, updateProspectAction } from "@/app/actions/prospection";
import { PIPELINE, PIPELINE_LABEL, PIPELINE_TONE, type Pipeline } from "@/lib/request-type";
import { CALLBACK_PRESETS, OUTCOMES, OUTCOME_LABEL, OUTCOME_TONE, SEGMENTS, SEGMENT_LABEL, bucketOf, cityKey, isSegment, type Outcome, type Segment } from "@/lib/prospection";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type P = {
  id: string; name: string; segment: Segment | null; city: string | null; postal_code: string | null; phone: string | null; email: string | null;
  contact_name: string | null; contact_role: string | null; next_call_at: string | null; next_call_note: string | null; appointment_at: string | null; appointment_place: string | null;
  last_call_at: string | null; last_call_outcome: string | null; call_count: number | null; source: string | null; is_reserved: boolean; pipeline: string | null;
};
const COLS = "id, name, segment, city, postal_code, phone, email, contact_name, contact_role, next_call_at, next_call_note, appointment_at, appointment_place, last_call_at, last_call_outcome, call_count, source, is_reserved, pipeline";

const VUES = [["traiter", "À traiter"], ["rappels", "Rappels"], ["rdv", "Rendez-vous"], ["interesses", "Intéressés"], ["jamais", "Jamais appelés"], ["fermes", "Fermés"], ["tous", "Tous"]] as const;
type Vue = (typeof VUES)[number][0];

const fmt = (iso: string) => new Date(iso).toLocaleString("fr-FR", { timeZone: "Europe/Paris", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const ago = (iso: string) => {
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  return d <= 0 ? "aujourd'hui" : d === 1 ? "hier" : `il y a ${d} j`;
};
const tel = (p: string) => `tel:${p.replace(/[^\d+]/g, "")}`;

export default async function ProspectionPage({ searchParams }: { searchParams: { vue?: string; ville?: string; type?: string; q?: string } }) {
  const sb = createClient();
  const { data, error } = await sb.from("clients").select(COLS).eq("status", "prospect").order("name");
  if (error) throw new Error(error.message);
  const all = ((data ?? []) as unknown as P[]).filter((c) => !c.is_reserved);
  const now = new Date();

  const vue: Vue = VUES.some(([k]) => k === searchParams.vue) ? (searchParams.vue as Vue) : "traiter";
  const ville = searchParams.ville ?? "";
  const type = isSegment(searchParams.type) ? searchParams.type : "";
  const q = (searchParams.q ?? "").trim().toLowerCase();

  // Choix de villes : toutes les villes présentes, avec le nombre de prospects encore ouverts.
  const byCity = new Map<string, { label: string; n: number }>();
  for (const c of all) {
    const k = cityKey(c.city) || "_";
    const cur = byCity.get(k) ?? { label: c.city?.trim() || "Ville non renseignée", n: 0 };
    if (bucketOf(c, now) !== "ferme") cur.n += 1;
    byCity.set(k, cur);
  }
  const villes = Array.from(byCity.entries()).sort((a, b) => b[1].n - a[1].n || a[1].label.localeCompare(b[1].label, "fr")).map(([value, v]) => ({ value, label: `${v.label} (${v.n})` }));
  const segCount = new Map<string, number>();
  for (const c of all) if (c.segment) segCount.set(c.segment, (segCount.get(c.segment) ?? 0) + 1);
  const types = SEGMENTS.filter(([k]) => segCount.has(k)).map(([k, l]) => ({ value: k, label: `${l} (${segCount.get(k)})` }));

  const scoped = all.filter((c) =>
    (!ville || (cityKey(c.city) || "_") === ville) && (!type || c.segment === type) &&
    (!q || [c.name, c.city, c.phone, c.email, c.contact_name].some((v) => (v ?? "").toLowerCase().includes(q))));
  const withB = scoped.map((c) => ({ c, b: bucketOf(c, now) }));
  const n = (f: (b: ReturnType<typeof bucketOf>, c: P) => boolean) => withB.filter((x) => f(x.b, x.c)).length;

  const counts: Record<Vue, number> = {
    traiter: n((b) => b === "retard" || b === "aujourdhui" || b === "jamais"), rappels: n((b, c) => !!c.next_call_at && b !== "ferme"), rdv: n((b) => b === "rdv"),
    interesses: n((b, c) => c.last_call_outcome === "interesse" && b !== "ferme"), jamais: n((b) => b === "jamais"), fermes: n((b) => b === "ferme"), tous: scoped.length
  };

  const rank = (x: { c: P; b: string }) => (x.b === "retard" ? 0 : x.b === "aujourdhui" ? 1 : 2);
  const t = (iso: string | null) => (iso ? new Date(iso).getTime() : Infinity);
  let list = withB.filter((x) => {
    switch (vue) {
      case "traiter": return x.b === "retard" || x.b === "aujourdhui" || x.b === "jamais";
      case "rappels": return !!x.c.next_call_at && x.b !== "ferme";
      case "rdv": return x.b === "rdv";
      case "interesses": return x.c.last_call_outcome === "interesse" && x.b !== "ferme";
      case "jamais": return x.b === "jamais";
      case "fermes": return x.b === "ferme";
      default: return true;
    }
  });
  list = list.sort((a, b) => vue === "rdv" ? t(a.c.appointment_at) - t(b.c.appointment_at)
    : vue === "rappels" ? t(a.c.next_call_at) - t(b.c.next_call_at)
    : rank(a) - rank(b) || t(a.c.next_call_at) - t(b.c.next_call_at) || Number(!!b.c.phone) - Number(!!a.c.phone) || a.c.name.localeCompare(b.c.name, "fr"));

  const qs = (over: Record<string, string>) => {
    const p = new URLSearchParams({ vue, ...(ville && { ville }), ...(type && { type }), ...(q && { q }), ...over });
    return `/prospection?${p.toString()}`;
  };
  const here = qs({});
  const tabs = VUES.map(([k, l]) => ({ href: qs({ vue: k }), label: l, count: counts[k], active: vue === k }));
  const noPhone = scoped.filter((c) => !c.phone && bucketOf(c, now) !== "ferme").length;

  return (
    <>
      <PageHeader title="Prospection" subtitle="Choisissez une ville, appelez, notez le résultat : le rappel et le rendez-vous se programment tout seuls."
        actions={<><Link href="/prospection/carte" className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-300 bg-card px-4 text-sm font-semibold hover:bg-secondary/60"><MapPin className="h-4 w-4" /> Carte</Link><a href="#ajouter" className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-300 bg-card px-4 text-sm font-semibold hover:bg-secondary/60"><UserPlus className="h-4 w-4" /> Ajouter un prospect</a></>} />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="À rappeler aujourd'hui" value={n((b) => b === "aujourdhui")} tone="orange" icon={AlarmClock} href={qs({ vue: "rappels" })} />
        <Stat label="Rappels en retard" value={n((b) => b === "retard")} tone="red" icon={CalendarClock} href={qs({ vue: "traiter" })} />
        <Stat label="Rendez-vous à venir" value={counts.rdv} tone="violet" icon={CalendarCheck} href={qs({ vue: "rdv" })} />
        <Stat label="Jamais appelés" value={counts.jamais} sub={noPhone ? `${noPhone} sans numéro` : undefined} tone="blue" icon={Phone} href={qs({ vue: "jamais" })} />
      </div>

      <ProspectFilters vue={vue} ville={ville} type={type} q={searchParams.q ?? ""} villes={villes} types={types} />
      <Tabs items={tabs} />

      {!list.length ? (
        <Card><Empty icon={Phone}>{vue === "traiter" ? "Rien à traiter pour cette sélection. Changez de ville ou ouvrez « Tous »." : "Aucun prospect dans cette vue."}</Empty></Card>
      ) : (
        <div className="grid gap-3">
          {list.map(({ c, b }) => {
            const outcome = c.last_call_outcome as Outcome | null;
            return (
              <Card key={c.id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                  <div className="min-w-0">
                    <Link href={`/clients/${c.id}`} className="block truncate text-[16px] font-semibold text-slate-900 hover:underline">{c.name}</Link>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
                      {c.segment && <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold">{SEGMENT_LABEL[c.segment]}</span>}
                      {c.pipeline && PIPELINE_LABEL[c.pipeline as Pipeline] && <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", PIPELINE_TONE[c.pipeline as Pipeline])}>{PIPELINE_LABEL[c.pipeline as Pipeline]}</span>}
                      {(c.city || c.postal_code) && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{[c.postal_code, c.city].filter(Boolean).join(" ")}</span>}
                      {c.contact_name && <span>{c.contact_name}{c.contact_role ? ` · ${c.contact_role}` : ""}</span>}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {c.phone ? <a href={tel(c.phone)} className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-4 text-[15px] font-semibold text-primary-foreground shadow-sm hover:opacity-90"><Phone className="h-4 w-4" />{c.phone}</a>
                      : <span className="inline-flex h-11 items-center gap-2 rounded-lg border border-dashed border-amber-400 bg-amber-50 px-3 text-sm font-medium text-amber-900"><PhoneOff className="h-4 w-4" />Pas de numéro</span>}
                    {c.email && <a href={`mailto:${c.email}`} aria-label="Écrire" className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-300 hover:bg-secondary/60"><Mail className="h-4 w-4" /></a>}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-semibold">
                  {b === "retard" && c.next_call_at && <span className="rounded-full bg-red-100 px-3 py-1 text-red-800">Rappel en retard · {fmt(c.next_call_at)}</span>}
                  {b === "aujourdhui" && c.next_call_at && <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-900">À rappeler aujourd&apos;hui · {fmt(c.next_call_at).split(" ").slice(-1)[0]}</span>}
                  {b === "avenir" && c.next_call_at && <span className="rounded-full bg-sky-100 px-3 py-1 text-sky-800">Rappel · {fmt(c.next_call_at)}</span>}
                  {b === "rdv" && c.appointment_at && <span className="rounded-full bg-violet-100 px-3 py-1 text-violet-800">RDV · {fmt(c.appointment_at)}{c.appointment_place ? ` · ${c.appointment_place}` : ""}</span>}
                  {b === "jamais" && <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">Jamais appelé</span>}
                  {outcome && c.last_call_at && <span className={cn("rounded-full px-3 py-1", OUTCOME_TONE[outcome])}>{OUTCOME_LABEL[outcome]} · {ago(c.last_call_at)}{(c.call_count ?? 0) > 1 ? ` · ${c.call_count} appels` : ""}</span>}
                  {c.next_call_note && b !== "rdv" && <span className="font-normal text-slate-600">« {c.next_call_note} »</span>}
                </div>

                <details className="group mt-3">
                  <summary className="flex h-11 cursor-pointer list-none items-center justify-between rounded-lg border border-slate-300 px-4 text-sm font-semibold hover:bg-secondary/50">
                    <span>Noter l&apos;appel / programmer un rappel ou un RDV</span><ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
                  </summary>
                  <form action={logCallAction.bind(null, c.id)} className="mt-3 grid gap-4 rounded-xl bg-secondary/40 p-4">
                    <input type="hidden" name="back" value={here} />
                    <fieldset>
                      <legend className="mb-2 text-sm font-semibold text-slate-700">Résultat de l&apos;appel *</legend>
                      <div className="flex flex-wrap gap-2">
                        {OUTCOMES.map(([v, l]) => (
                          <label key={v} className="cursor-pointer">
                            <input type="radio" name="outcome" value={v} required className="peer sr-only" />
                            <span className="inline-flex h-10 items-center rounded-full border border-slate-300 bg-card px-4 text-sm font-medium peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:ring-4 peer-focus-visible:ring-primary/20">{l}</span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                    <Field label="Note"><Input name="note" placeholder="Ce qui a été dit, ce qu'il faut préparer…" /></Field>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="Rappeler" hint="« Automatique » : demain si pas de réponse, 3 jours si intéressé.">
                        <Select name="rappel" defaultValue="auto">{CALLBACK_PRESETS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
                      </Field>
                      <Field label="Date précise du rappel" hint="Seulement si « Date précise… » est choisi."><Input type="datetime-local" name="rappel_at" /></Field>
                      <Field label="Rendez-vous le" hint="Seulement si le résultat est « Rendez-vous pris »."><Input type="datetime-local" name="rdv_at" /></Field>
                      <Field label="Lieu du rendez-vous"><Input name="rdv_place" placeholder="Leur bureau, visio, un logement…" defaultValue={c.appointment_place ?? ""} /></Field>
                    </div>

                    <details open={!c.phone || !c.contact_name} className="rounded-lg border border-slate-300 bg-card p-3">
                      <summary className="cursor-pointer text-sm font-semibold text-slate-700">Compléter la fiche</summary>
                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        <Field label="Interlocuteur"><Input name="contact_name" defaultValue={c.contact_name ?? ""} placeholder="Prénom Nom" /></Field>
                        <Field label="Fonction"><Input name="contact_role" defaultValue={c.contact_role ?? ""} placeholder="Gérant, responsable ménage…" /></Field>
                        <Field label="Téléphone"><Input name="phone" type="tel" defaultValue={c.phone ?? ""} /></Field>
                        <Field label="E-mail"><Input name="email" type="email" defaultValue={c.email ?? ""} /></Field>
                        <Field label="Type de structure">
                          <Select name="segment" defaultValue={c.segment ?? ""}><option value="">—</option>{SEGMENTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
                        </Field>
                      </div>
                    </details>
                    <div><Button>Enregistrer l&apos;appel</Button></div>
                  </form>
                </details>

                <details className="group mt-2">
                  <summary className="flex h-11 cursor-pointer list-none items-center justify-between rounded-lg border border-slate-300 px-4 text-sm font-semibold hover:bg-secondary/50">
                    <span>Compléter la fiche / faire avancer vers « client »</span><ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="mt-3 grid gap-4 rounded-xl bg-secondary/40 p-4">
                    <form action={updateProspectAction.bind(null, c.id)} className="grid gap-3 sm:grid-cols-2">
                      <input type="hidden" name="back" value={here} />
                      <Field label="Nom du décideur"><Input name="contact_name" defaultValue={c.contact_name ?? ""} placeholder="Prénom Nom" /></Field>
                      <Field label="Rôle"><Input name="contact_role" defaultValue={c.contact_role ?? ""} placeholder="Gérant, responsable ménage…" /></Field>
                      <Field label="E-mail"><Input name="email" type="email" defaultValue={c.email ?? ""} /></Field>
                      <Field label="Téléphone"><Input name="phone" type="tel" defaultValue={c.phone ?? ""} /></Field>
                      <Field label="Type de structure">
                        <Select name="segment" defaultValue={c.segment ?? ""}><option value="">—</option>{SEGMENTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
                      </Field>
                      <Field label="Remarque" hint="Ajoutée à l'historique de la fiche."><Input name="remarque" placeholder="Ce qu'il faut retenir…" /></Field>
                      <div className="sm:col-span-2"><Button>Enregistrer la fiche</Button></div>
                    </form>
                    <form action={setProspectStageAction.bind(null, c.id)} className="grid gap-3 border-t border-slate-300 pt-4 sm:grid-cols-[1fr_auto] sm:items-end">
                      <input type="hidden" name="back" value={here} />
                      <Field label="Étape" hint="« Actif » : le prospect devient client et passe dans la page Clients.">
                        <Select name="pipeline" defaultValue={c.pipeline ?? "nouveau_prospect"}>{PIPELINE.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
                      </Field>
                      <Button>Changer l&apos;étape</Button>
                    </form>
                    <form action={setProspectStageAction.bind(null, c.id)}>
                      <input type="hidden" name="back" value={here} />
                      <input type="hidden" name="pipeline" value="client_actif" />
                      <Button variant="outline">Il devient client</Button>
                    </form>
                  </div>
                </details>
              </Card>
            );
          })}
        </div>
      )}

      <Card id="ajouter" className="mt-8 p-5">
        <h2 className="mb-1 flex items-center gap-2 text-[15px] font-semibold"><Plus className="h-4 w-4" /> Ajouter un prospect</h2>
        <p className="mb-4 text-sm text-muted-foreground">Une conciergerie trouvée en passant : nom, ville et numéro suffisent, le reste se complète après l&apos;appel.</p>
        <form action={addProspectAction} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <input type="hidden" name="back" value={here} />
          <Field label="Nom *"><Input name="name" required /></Field>
          <Field label="Téléphone"><Input name="phone" type="tel" /></Field>
          <Field label="Ville"><Input name="city" defaultValue={ville && byCity.get(ville)?.label !== "Ville non renseignée" ? byCity.get(ville)?.label : ""} /></Field>
          <Field label="Type"><Select name="segment" defaultValue="conciergerie">{SEGMENTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
          <Field label="Interlocuteur"><Input name="contact_name" /></Field>
          <Field label="E-mail"><Input name="email" type="email" /></Field>
          <div className="sm:col-span-2 lg:col-span-3"><Button>Ajouter</Button></div>
        </form>
      </Card>
    </>
  );
}
