import { Avatar } from "@/components/ui/avatar";
import Link from "next/link";
import { cookies } from "next/headers";
import { Download, ExternalLink } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { addDays, isoWeekday, parisToday } from "@/lib/domain/dates";
import { PageHeader, Empty } from "@/components/crm/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select } from "@/components/ui/form";
import { Tabs } from "@/components/ui/tabs";
import { ConfirmAction } from "@/components/crm/confirm-action";
import { approveCleanerAction, renewCleanerLinkAction, setCleanerStatusAction, toggleFavoriteAction, publishJobAction, publishAllJobsAction, cancelJobAction, validateJobAction, requestRedoAction, saveMarketplaceSettingsAction, createPayoutsAction, markPayoutPaidAction, setDepartureAction, sendControlAction, setLinenStatusAction, acceptBookingAction, refuseBookingAction, createManualJobAction, createManualPayoutAction, reanalyzeJobAction, createCourierAction, renewCourierLinkAction, setCourierActiveAction, setListingLinenAction, setCleanerLaundryAction } from "@/app/actions/nettoyeurs";
import { JOB_STATUS, LINEN_STEP, dayFr, eur, slot } from "@/lib/cleaner-ui";
import { aiConfigured } from "@/lib/ai-inspect";
import { formatDate } from "@/lib/utils";
import { LiveMapLazy } from "@/components/crm/live-map-lazy";
import { LiveRefreshBadge } from "@/components/crm/live-refresh";
import { adminLiveAction } from "@/app/actions/live";
import { isOwner } from "@/lib/auth";
import { LiveTracking } from "@/components/live/live-map";
import { Stat } from "@/components/crm/home-kit";

export const dynamic = "force-dynamic";
export const metadata = { title: "Nettoyeurs" };
const href = (t: string) => `/nettoyeurs?tab=${t}`;
const TABS = ["carte", "direct", "reservations", "demandes", "inscriptions", "nettoyeurs", "draps", "paiements", "reglages"];

/** Nettoyeurs indépendants : demandes à publier et à vérifier, inscriptions à valider, favoris, paiements et réglages des parts. */
export default async function CleanersPage({ searchParams }: { searchParams: { tab?: string } }) {
  const tab = TABS.includes(searchParams.tab ?? "") ? searchParams.tab! : "carte";
  const sb = createClient();
  const today = parisToday();
  const [cl, jobs, fav, pay, set, clients, pub, photos, linen, staffRes, bookRes, courRes, runRes, stockRes, attRes] = await Promise.all([
    sb.from("cleaners").select("*").order("created_at", { ascending: false }),
    sb.from("cleaning_jobs").select("*, cleaners!cleaning_jobs_cleaner_id_fkey(full_name), clients(name)").neq("status", "annulee").gte("job_date", addDays(today, -30)).order("job_date"),
    sb.from("cleaner_favorites").select("cleaner_id, client_id, cleaners(full_name), clients(name)"),
    sb.from("cleaning_payouts").select("*, cleaners(full_name, iban)").order("created_at", { ascending: false }).limit(60),
    sb.from("marketplace_settings").select("*").maybeSingle(),
    sb.from("clients").select("id, name").neq("status", "inactif").order("name"),
    sb.from("interventions").select("id, title, scheduled_date, clients(name)").like("source_key", "conc:%").is("staff_id", null).is("assignee", null).gte("scheduled_date", today).lte("scheduled_date", addDays(today, 30)).not("stage", "in", "(annulee,terminee,validee,facturable,facturee)").order("scheduled_date"),
    sb.from("cleaning_job_photos").select("id, job_id, kind, room").order("created_at"),
    sb.from("cleaning_linen").select("*, cleaning_jobs(title, job_date, cleaners!cleaning_jobs_cleaner_id_fkey(full_name))").order("updated_at", { ascending: false }).limit(60),
    sb.from("staff").select("id, full_name").eq("active", true).order("full_name"),
    sb.from("cleaning_bookings").select("*").order("created_at", { ascending: false }).limit(60),
    sb.from("linen_couriers").select("*").order("created_at"),
    sb.from("linen_runs").select("*, linen_couriers(full_name), cleaning_jobs(title, city, job_date, status)").gte("due_date", addDays(today, -2)).order("due_date").limit(120),
    sb.from("concierge_listings").select("id, name, linen_clean, linen_dirty, linen_per_stay, clients!concierge_listings_client_id_fkey(name)").order("name"),
    sb.from("training_attempts").select("cleaner_id, module, score, passed, created_at").order("created_at", { ascending: false }).limit(500)
  ]);
  const attempts = (attRes.error ? [] : (attRes.data ?? [])) as any[];
  const MOD_LABEL: Record<string, string> = { app: "App", process: "Ménage", incident: "Casse" };
  /** Résultat de formation d'un nettoyeur, module par module (meilleure note, nombre d'essais, dernier passage). */
  const training = (id: string) => ["app", "process", "incident"].map((m) => {
    const a = attempts.filter((x) => x.cleaner_id === id && x.module === m);
    return { label: MOD_LABEL[m], tries: a.length, best: a.length ? Math.max(...a.map((x) => x.score)) : null, passed: a.some((x) => x.passed), last: a[0]?.created_at as string | undefined };
  });
  const stock = (stockRes.error ? [] : (stockRes.data ?? [])) as any[], lowStock = stock.filter((l) => l.linen_per_stay > 0 && l.linen_clean < l.linen_per_stay);
  const couriers = (courRes.error ? [] : (courRes.data ?? [])) as any[], linenRuns = (runRes.error ? [] : (runRes.data ?? [])) as any[];
  if (cl.error) return (<><PageHeader title="Nettoyeurs" /><Card><Empty>Les nettoyeurs s&apos;installent : réessayez dans une minute.</Empty></Card></>);
  for (const r of [jobs, fav, pay, set, clients, pub]) if (r.error) throw new Error(r.error.message);
  const photoRows = (photos.error ? [] : (photos.data ?? [])) as any[], linenRows = (linen.error ? [] : (linen.data ?? [])) as any[], staffList = (staffRes.data ?? []) as any[];
  const bookings = (bookRes.error ? [] : (bookRes.data ?? [])) as any[], newBookings = bookings.filter((b) => b.status === "nouvelle");
  const linenOpen = linenRows.filter((l) => l.status !== "remis");
  const cleaners = (cl.data ?? []) as any[], J = (jobs.data ?? []) as any[], S = set.data as any;
  const taken = new Set(J.map((j) => j.intervention_id));
  const toPublish = ((pub.data ?? []) as any[]).filter((i) => !taken.has(i.id));
  const pending = cleaners.filter((c) => c.status === "en_attente"), active = cleaners.filter((c) => ["actif", "suspendu"].includes(c.status));
  const toCheck = J.filter((j) => j.status === "a_verifier");
  let fresh: { name: string; url: string; mailed: boolean } | null = null;
  try { fresh = JSON.parse(decodeURIComponent(cookies().get("cleaner_link")?.value ?? "null")); } catch { fresh = null; }
  const mon = addDays(today, 1 - isoWeekday(today));
  const lastMon = addDays(mon, -7), lastSun = addDays(mon, -1);
  const unpaid = new Map<string, { name: string; iban: boolean; n: number; sum: number }>();
  for (const j of J.filter((x) => x.status === "validee" && !x.payout_id && x.cleaner_id)) { const e = unpaid.get(j.cleaner_id) ?? { name: j.cleaners?.full_name ?? "", iban: !!cleaners.find((c) => c.id === j.cleaner_id)?.iban, n: 0, sum: 0 }; e.n++; e.sum += Number(j.cleaner_amount ?? 0); unpaid.set(j.cleaner_id, e); }
  const toPay = ((pay.data ?? []) as any[]).filter((p) => p.status === "a_payer");
  const tabs = [
    { href: href("carte"), label: "Carte en direct", count: null, active: tab === "carte" },
    { href: href("direct"), label: "En direct", count: J.filter((j) => j.status === "ouverte").length || null, active: tab === "direct" },
    { href: href("reservations"), label: "Réservations", count: newBookings.length || null, active: tab === "reservations" },
    { href: href("demandes"), label: "Demandes", count: toCheck.length + toPublish.length || null, active: tab === "demandes" },
    { href: href("inscriptions"), label: "Inscriptions", count: pending.length || null, active: tab === "inscriptions" },
    { href: href("nettoyeurs"), label: "Nettoyeurs", count: active.length || null, active: tab === "nettoyeurs" },
    { href: href("draps"), label: "Linge", count: (lowStock.length + linenOpen.length + linenRuns.filter((r) => r.status !== "fait" && r.due_date <= today && r.cleaning_jobs?.status !== "annulee").length) || null, active: tab === "draps" },
    { href: href("paiements"), label: "Paiements", count: toPay.length || null, active: tab === "paiements" },
    { href: href("reglages"), label: "Réglages", count: null, active: tab === "reglages" }
  ];
  const origin = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "";
  const live = (await isOwner()) ? await adminLiveAction() : [];
  return (
    <>
      <PageHeader title="Nettoyeurs" subtitle="Des indépendants font les ménages de vos Airbnb : ils acceptent, vous vérifiez, ils sont payés par virement." />
      <p className="-mt-2 mb-3 text-sm"><Link className="font-semibold text-primary underline" href="/nettoyeurs/messages">💬 Messages des ménages</Link></p>
      <Tabs items={tabs} />
      {live.length > 0 && (
        <section className="mb-6" aria-label="Ménages en direct">
          <h2 className="pce-title mb-3 text-[20px] text-foreground">En direct aujourd&apos;hui</h2>
          <div className="grid gap-3 lg:grid-cols-2"><LiveTracking mode="admin" initial={live} showClient /></div>
        </section>
      )}
      {fresh && (
        <div className="mb-4 space-y-2 rounded-xl bg-secondary p-4 text-sm">
          <div className="font-medium text-foreground">Lien de {fresh.name} : affiché une seule fois{fresh.mailed ? " (envoyé aussi par e-mail)" : " (e-mail non envoyé : transmettez-le vous-même)"}</div>
          <input readOnly value={fresh.url} aria-label="Lien du nettoyeur" className="w-full select-all rounded-md border bg-white px-3 py-2 font-mono text-xs" />
        </div>
      )}

      {tab === "carte" && (() => {
        const ago = (iso: string | null) => { if (!iso) return "jamais vu"; const m = Math.round((Date.now() - Date.parse(iso)) / 60000); return m < 1 ? "à l'instant" : m < 60 ? `il y a ${m} min` : `il y a ${Math.round(m / 60)} h`; };
        const fresh = (c: any) => c.last_lat != null && c.last_seen_at && Date.now() - Date.parse(c.last_seen_at) < 10 * 60000;
        const pos = (c: any) => (fresh(c) ? { lat: c.last_lat as number, lng: c.last_lng as number } : c.lat != null ? { lat: c.lat as number, lng: c.lng as number } : null);
        const live = J.filter((j) => ["ouverte", "acceptee", "a_verifier", "a_reprendre"].includes(j.status) && j.job_date >= today && j.lat != null);
        const mapCleaners = cleaners.filter((c) => c.status === "actif" && pos(c)).map((c) => {
          const mine = live.find((j) => j.cleaner_id === c.id && ["acceptee", "a_reprendre"].includes(j.status));
          return { id: c.id, name: c.full_name, ...pos(c)!, online: !!c.online, live: fresh(c), seen: ago(c.last_seen_at), goingTo: mine ? { lat: mine.lat, lng: mine.lng, title: mine.title } : null };
        });
        for (const k of couriers.filter((x) => x.active && x.last_lat != null && x.last_seen_at && Date.now() - Date.parse(x.last_seen_at) < 30 * 60000)) mapCleaners.push({ id: k.id, name: `🚚 ${k.full_name} (linge)`, lat: k.last_lat, lng: k.last_lng, online: true, live: true, seen: ago(k.last_seen_at), goingTo: null });
        const mapJobs = live.map((j) => ({ id: j.id, lat: j.lat, lng: j.lng, title: j.title, sub: `${dayFr(j.job_date)} · ${j.city ?? ""} · ${JOB_STATUS[j.status] ?? j.status}${j.cleaners?.full_name ? ` · ${j.cleaners.full_name}` : ""}`, status: (j.status === "a_reprendre" ? "acceptee" : j.status) as "ouverte" | "acceptee" | "a_verifier" }));
        const byZone = new Map<string, { label: string; lat: number; lng: number; jobs: number; accepted: number; n: number }>();
        for (const j of live) { const k = j.postal_code ?? "?"; const z = byZone.get(k) ?? { label: `${j.city ?? ""} ${k}`.trim(), lat: 0, lng: 0, jobs: 0, accepted: 0, n: 0 }; z.lat += j.lat; z.lng += j.lng; z.n++; if (j.status === "ouverte") z.jobs++; else z.accepted++; byZone.set(k, z); }
        const onlineN = cleaners.filter((c) => c.status === "actif" && c.online);
        const zones = [...byZone.values()].map((z) => ({ label: z.label, lat: z.lat / z.n, lng: z.lng / z.n, jobs: z.jobs, accepted: z.accepted, online: onlineN.filter((c) => { const p = pos(c); return p && Math.hypot(p.lat - z.lat / z.n, p.lng - z.lng / z.n) * 111 <= (c.radius_km ?? 15); }).length })).sort((a, b) => b.jobs - a.jobs);
        const openLate = J.filter((j) => j.status === "ouverte" && j.job_date >= today && Date.now() - Date.parse(j.created_at) > 5 * 60000);
        return (
          <>
            <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
              <LiveRefreshBadge />
              <span><b>{onlineN.length}</b> nettoyeur(s) en ligne</span>
              <span><b>{J.filter((j) => j.status === "ouverte" && j.job_date >= today).length}</b> ménage(s) à pourvoir</span>
              <span><b>{J.filter((j) => ["acceptee", "a_reprendre"].includes(j.status) && j.job_date >= today).length}</b> accepté(s)</span>
              {openLate.length > 0 && <span className="font-semibold text-red-700">{openLate.length} ménage(s) sans preneur depuis plus de 5 min</span>}
            </div>
            <LiveMapLazy cleaners={mapCleaners} jobs={mapJobs} zones={zones} />
            <p className="mt-2 text-xs text-muted-foreground">Vert : nettoyeur en ligne · gris : hors ligne · rouge : ménage à pourvoir · bleu : accepté (trait pointillé = où il va) · orange : à vérifier. Cercles : affluence (rouge = forte demande). Position GPS en direct seulement quand l&apos;application du nettoyeur est ouverte ; sinon, son adresse.</p>
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader><CardTitle>Affluence par zone</CardTitle></CardHeader>
                {!zones.length ? <Empty>Aucun ménage à venir : la carte s&apos;anime dès qu&apos;un ménage est publié.</Empty> : <ul className="divide-y text-sm">{zones.map((z) => (
                  <li key={z.label} className="flex items-center gap-3 px-5 py-2.5"><span className="min-w-0 flex-1 font-medium">{z.label}</span><span className="text-xs text-muted-foreground">{z.jobs} à pourvoir · {z.accepted} accepté(s) · {z.online} en ligne</span>
                    <Badge tone={z.jobs >= 3 ? "red" : z.jobs >= 1 ? "orange" : "green"}>{z.jobs > z.online ? "Manque de monde" : z.jobs >= 1 ? "Demande" : "Couvert"}</Badge></li>
                ))}</ul>}
              </Card>
              <Card>
                <CardHeader><CardTitle>Nettoyeurs</CardTitle></CardHeader>
                {!cleaners.filter((c) => c.status === "actif").length ? <Empty>Aucun nettoyeur actif.</Empty> : <ul className="divide-y text-sm">{cleaners.filter((c) => c.status === "actif").sort((a, b) => Number(!!b.online) - Number(!!a.online)).map((c) => {
                  const mine = live.find((j) => j.cleaner_id === c.id && ["acceptee", "a_reprendre"].includes(j.status));
                  return (<li key={c.id} className="flex items-center gap-3 px-5 py-2.5"><span className={`h-2.5 w-2.5 shrink-0 rounded-full ${c.online ? "bg-emerald-500" : "bg-slate-300"}`} /><span className="min-w-0 flex-1"><b className="font-medium">{c.full_name}</b>{c.certified_at ? <Badge tone="green">Certifié · {c.training_score} %</Badge> : <Badge tone="orange">Formation à faire</Badge>} {c.lave_linge ? <Badge tone="blue">Linge en laverie</Badge> : null} {c.identity_status === "verifie" ? <Badge tone="green">Identité vérifiée</Badge> : c.identity_status === "non_requis" ? null : <Badge tone="orange">{c.identity_status === "en_cours" ? "Identité en cours" : c.identity_status === "echec" ? "Identité refusée" : "Identité à vérifier"}</Badge>}<span className="block text-xs text-muted-foreground">SIRET {c.siret ?? "manquant"} · {c.online ? "En ligne" : "Hors ligne"} · vu {ago(c.last_seen_at)}{mine ? ` · va à : ${mine.title} (${mine.city ?? ""})` : ""}</span></span></li>);
                })}</ul>}
              </Card>
            </div>
          </>
        );
      })()}

      {tab === "direct" && (() => {
        const openJ = J.filter((j) => j.status === "ouverte" && j.job_date >= today), accepted = J.filter((j) => ["acceptee", "a_reprendre"].includes(j.status) && j.job_date >= addDays(today, -1)), sent = J.filter((j) => j.status === "a_verifier");
        const soon = (d: string) => d <= addDays(today, 1);
        const col = (title: string, tone: string, rows: any[], line: (j: any) => string, empty: string) => (
          <Card className={tone}>
            <CardHeader><CardTitle>{title} ({rows.length})</CardTitle></CardHeader>
            {!rows.length ? <Empty>{empty}</Empty> : <ul className="divide-y text-sm">{rows.map((j) => <li key={j.id} className="px-5 py-2.5"><b className="font-medium">{j.title}</b><span className="block text-xs text-muted-foreground">{line(j)}</span></li>)}</ul>}
          </Card>
        );
        return (
          <>
            <p className="mb-3 text-sm text-muted-foreground">Chaque réservation Airbnb ou Booking devient un ménage proposé automatiquement aux nettoyeurs de la zone. Vous recevez un e-mail à chaque acceptation, et une alerte si personne n&apos;accepte à moins de 24 h.</p>
            <div className="grid gap-4 lg:grid-cols-3">
              {col("À pourvoir", openJ.some((j) => soon(j.job_date)) ? "border-red-300" : "", openJ, (j) => `${dayFr(j.job_date)} · ${j.city ?? ""} · ${eur(j.cleaner_amount)} pour le nettoyeur · marge ${eur(Number(j.price_ht ?? 0) - Number(j.cleaner_amount ?? 0))}${Number(j.price_ht ?? 0) > 0 && (Number(j.price_ht) - Number(j.cleaner_amount ?? 0)) / Number(j.price_ht) < 0.1 ? " · MARGE FAIBLE" : ""}${soon(j.job_date) ? " · URGENT : sans nettoyeur d'ici demain" : ""}`, "Aucun ménage en attente de nettoyeur.")}
              {col("Acceptés", "", accepted, (j) => `${dayFr(j.job_date)} · ${j.cleaners?.full_name ?? "—"}${j.status === "a_reprendre" ? " · à reprendre" : ""}`, "Aucun ménage accepté à venir.")}
              {col("Envoyés pour vérification", sent.length ? "border-amber-300" : "", sent, (j) => `${j.cleaners?.full_name ?? ""} · ${dayFr(j.job_date)} · à valider dans l'onglet Demandes`, "Rien à vérifier.")}
            </div>
            <Card className="mt-4">
              <CardHeader><CardTitle>Publier un ménage maintenant</CardTitle></CardHeader>
              <form action={createManualJobAction} className="grid gap-3 px-5 pb-5 sm:grid-cols-3">
                <Field label="Client"><Select name="client_id" required defaultValue="">{<option value="" disabled>Choisir…</option>}{((clients.data ?? []) as any[]).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
                <Field label="Date"><Input name="job_date" type="date" required min={today} /></Field>
                <Field label="Prix HT facturé"><Input name="price_ht" type="number" step="0.01" min="0" required /></Field>
                <Field label="Type"><Select name="job_kind" defaultValue="logement"><option value="logement">Logement (Airbnb, ménage)</option><option value="bureau">Bureaux</option></Select></Field>
                <Field label="Durée prévue (h)" hint="Sert au plancher horaire"><Input name="duration_hours" type="number" step="0.5" min="0" /></Field>
                <Field label="Adresse"><Input name="address" /></Field>
                <Field label="Code postal"><Input name="postal_code" required inputMode="numeric" maxLength={5} /></Field>
                <Field label="Ville"><Input name="city" /></Field>
                <Field label="Consignes d'accès (visibles après acceptation)"><Input name="access_notes" /></Field>
                <Field label="Rémunération du nettoyeur (€)" hint="Vide = calcul automatique"><Input name="cleaner_amount" type="number" step="0.01" min="0" /></Field>
                <Field label="Nettoyeur imposé" hint="Vide = proposé à tous"><Select name="cleaner_id" defaultValue=""><option value="">Proposer à tous</option>{cleaners.filter((c) => c.status === "actif").map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}</Select></Field>
                <Field label="Répéter chaque semaine jusqu'au" hint="Même jour de la semaine, 26 fois max"><Input name="repeat_until" type="date" min={today} /></Field>
                <div className="flex items-end"><Button>Publier</Button></div>
              </form>
            </Card>
          </>
        );
      })()}

      {tab === "reservations" && (
        <Card>
          <CardHeader><CardTitle>Réservations de ménage ({newBookings.length} à traiter)</CardTitle><a href={`${origin}/reserver`} target="_blank" rel="noreferrer" className="text-xs font-semibold text-primary hover:underline">Page de réservation à partager</a></CardHeader>
          {!bookings.length ? <Empty>Aucune réservation. Partagez la page de réservation : un particulier ou un propriétaire demande un ménage en quelques clics.</Empty> : (
            <ul className="divide-y text-sm">{bookings.map((b) => (
              <li key={b.id} className="space-y-2 px-5 py-3">
                <div className="flex flex-wrap items-center gap-2"><b className="font-medium">{b.name}</b><span className="text-muted-foreground">{b.email}{b.phone ? ` · ${b.phone}` : ""}</span><Badge tone={b.status === "nouvelle" ? "blue" : b.status === "acceptee" ? "green" : "gray"}>{b.status === "nouvelle" ? "Nouvelle" : b.status === "acceptee" ? "Acceptée" : "Refusée"}</Badge></div>
                <div className="text-xs text-muted-foreground">{({ studio: "Studio", t2: "2 pièces", t3: "3 pièces", maison: "Maison" } as Record<string, string>)[b.kind]} · {dayFr(b.job_date)} · {b.address}, {b.postal_code} {b.city} · {eur(b.price_ht)} HT{b.access_notes ? ` · accès : ${b.access_notes}` : ""}{b.note ? ` · ${b.note}` : ""}</div>
                {b.status === "nouvelle" && (
                  <div className="flex flex-wrap items-center gap-3">
                    <form action={acceptBookingAction.bind(null, b.id)} className="flex flex-wrap items-center gap-2"><Input name="price_ht" inputMode="decimal" defaultValue={b.price_ht} aria-label="Prix HT" className="h-9 w-24" /><span className="text-xs text-muted-foreground">€ HT</span><Button size="sm">Accepter et publier aux nettoyeurs</Button></form>
                    <ConfirmAction action={refuseBookingAction.bind(null, b.id)} label="Refuser" size="sm" variant="ghost" title="Refuser cette réservation ?" description="Le client n'est pas prévenu automatiquement : écrivez-lui." confirmLabel="Refuser" />
                  </div>
                )}
              </li>
            ))}</ul>
          )}
        </Card>
      )}

      {tab === "demandes" && (
        <>
          <Card className="mb-4">
            <CardHeader><CardTitle>Ménages à publier ({toPublish.length})</CardTitle>
              {toPublish.length > 0 && <form action={publishAllJobsAction}><Button size="sm">Tout publier</Button></form>}</CardHeader>
            {!toPublish.length ? <Empty>Aucun ménage en attente : tous ceux des 30 prochains jours sont publiés ou ont un agent.</Empty> : (
              <ul className="divide-y text-sm">{toPublish.map((i: any) => (
                <li key={i.id} className="flex flex-wrap items-center gap-3 px-5 py-2.5"><span className="min-w-0 flex-1"><b className="font-medium">{i.title}</b><span className="block text-xs text-muted-foreground">{dayFr(i.scheduled_date)} · {i.clients?.name}</span></span>
                  <form action={publishJobAction.bind(null, i.id)}><Button size="sm" variant="outline">Publier aux nettoyeurs</Button></form></li>
              ))}</ul>
            )}
          </Card>
          {toCheck.length > 0 && (
            <Card className="mb-4 border-amber-300">
              <CardHeader><CardTitle>À vérifier ({toCheck.length})</CardTitle></CardHeader>
              <ul className="divide-y text-sm">{toCheck.map((j) => {
                const ph = photoRows.filter((p) => p.job_id === j.id), rep = j.ai_report as any, bef = j.before_report as any;
                return (
                <li key={j.id} id={`job-${j.id}`} className="scroll-mt-24 space-y-3 px-5 py-3 target:bg-amber-50">
                  <div><b className="font-medium">{j.title}</b> · {j.cleaners?.full_name} · {dayFr(j.job_date)} · {eur(j.cleaner_amount)} pour le nettoyeur</div>
                  {j.check_note && <p className="rounded-md bg-blue-50 p-2 text-xs text-blue-900"><b>Pourquoi vous le voyez :</b> {j.check_note}.</p>}
                  {j.cleaner_note && <p className="rounded-md bg-muted p-2 text-xs">Mot du nettoyeur : {j.cleaner_note}</p>}
                  {Array.isArray(j.checklist) && j.checklist.length > 0 && (() => { const miss = (j.checklist as any[]).filter((t) => !t.done); return (
                    <p className={`rounded-md p-2 text-xs ${miss.length ? "bg-amber-50 text-amber-900" : "bg-emerald-50 text-emerald-900"}`}><b>Tâches : {j.checklist.length - miss.length}/{j.checklist.length} cochées.</b>{miss.length ? ` Non cochées : ${miss.map((t) => t.label).join(" ; ")}` : ""}</p>); })()}
                  <div className={`rounded-md p-3 text-xs ${j.ai_status === "reprise" ? "bg-red-50 text-red-900" : j.ai_status === "ok" ? "bg-emerald-50 text-emerald-900" : "bg-secondary"}`}>
                    <b className="block text-[13px]">Contrôle automatique : {j.ai_status === "ok" ? "rien à signaler" : j.ai_status === "reprise" ? "reprise demandée" : j.ai_status === "indisponible" ? "indisponible" : "en cours"}</b>
                    {rep?.summary && <p className="mt-0.5">{rep.summary}{rep.confidence ? ` (confiance ${rep.confidence})` : ""}</p>}
                    {Array.isArray(rep?.remaining) && rep.remaining.length > 0 && <ul className="mt-1 list-disc pl-4">{rep.remaining.map((r: any, i: number) => <li key={i}><b>{r.zone}</b> {r.why}</li>)}</ul>}
                    {Array.isArray(rep?.doubts) && rep.doubts.length > 0 && <div className="mt-1 rounded bg-amber-50 p-2 text-amber-900"><b>À regarder par vous, l&apos;IA n&apos;est pas sûre :</b><ul className="list-disc pl-4">{rep.doubts.map((r: any, i: number) => <li key={i}><b>{r.zone}</b> {r.why}</li>)}</ul></div>}
                    {[["Objet non vu à l'arrivée", bef?.absent], ["Objet non retrouvé à la fin", rep?.objects_missing], ["Objet abîmé", rep?.damage]].map(([t, l]: any) => Array.isArray(l) && l.length > 0 ? <div key={t} className="mt-1 rounded bg-red-100 p-2 text-red-900"><b>{t} (d&apos;après les films, à vérifier sur place) :</b><ul className="list-disc pl-4">{l.map((o: any, i: number) => <li key={i}>{o.object}{o.room ? ` (${o.room})` : ""}{o.why ? ` : ${o.why}` : ""}</li>)}</ul></div> : null)}
                    {Array.isArray(bef?.items) && bef.items.length > 0 && <p className="mt-1 text-muted-foreground">Relevé avant : {bef.items.map((x: any) => x.zone).join(", ")}</p>}
                    {j.ai_status === "indisponible" && !aiConfigured() && <p className="mt-0.5">L&apos;analyse par IA n&apos;est pas activée (clé manquante) : regardez les photos ci-dessous.</p>}
                  </div>
                  {ph.length > 0 && <div className="flex flex-wrap gap-2">{ph.map((p) => <a key={p.id} href={`/api/nettoyeurs/photo/${p.id}`} target="_blank" rel="noreferrer" className="block"><img src={`/api/nettoyeurs/photo/${p.id}`} alt={`Photo ${p.kind === "avant" ? "avant" : "après"}`} className="h-20 w-20 rounded-lg border object-cover" /><span className="block max-w-20 truncate text-center text-[10px] text-muted-foreground">{p.room ? `${p.room} · ` : ""}{p.kind === "avant" ? "avant" : "après"}</span></a>)}</div>}
                  <div className="flex flex-wrap items-start gap-3">
                    <form action={validateJobAction.bind(null, j.id)}><Button size="sm">Valider (le nettoyeur peut partir)</Button></form>
                    <form action={reanalyzeJobAction.bind(null, j.id)}><Button size="sm" variant="outline">{j.ai_status === "indisponible" || !j.ai_status ? "Lancer l'analyse par l'IA" : "Relancer l'analyse par l'IA"}</Button></form>
                    <form action={requestRedoAction.bind(null, j.id)} className="flex flex-wrap gap-2"><Input name="note" placeholder="Ce qu'il faut reprendre…" className="h-9 w-64" /><Button size="sm" variant="outline">Demander de repasser</Button></form>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 border-t pt-2">
                    {j.control_intervention_id ? <span className="text-xs text-muted-foreground">Contrôle sur place demandé à un agent.</span> : (
                      <form action={sendControlAction.bind(null, j.id)} className="flex flex-wrap items-center gap-2"><Select name="staff_id" required defaultValue="" className="h-9 w-48"><option value="" disabled>Agent à envoyer…</option>{staffList.map((x) => <option key={x.id} value={x.id}>{x.full_name}</option>)}</Select><Button size="sm" variant="outline">Envoyer vérifier sur place</Button></form>
                    )}
                    <form action={setDepartureAction.bind(null, j.id, "rester")}><Button size="sm" variant="ghost">Demander de rester</Button></form>
                    <form action={setDepartureAction.bind(null, j.id, "partir")}><Button size="sm" variant="ghost">Autoriser à partir</Button></form>
                  </div>
                </li>
              );})}</ul>
            </Card>
          )}
          {J.some((j) => j.status === "a_reprendre" && j.ai_status === "reprise") && (
            <Card className="mb-4 border-red-300">
              <CardHeader><CardTitle>Défauts détectés par l&apos;IA : reprise en cours ({J.filter((j) => j.status === "a_reprendre" && j.ai_status === "reprise").length})</CardTitle></CardHeader>
              <ul className="divide-y text-sm">{J.filter((j) => j.status === "a_reprendre" && j.ai_status === "reprise").map((j) => { const rep = j.ai_report as any, ph = photoRows.filter((p) => p.job_id === j.id); return (
                <li key={j.id} id={`job-${j.id}`} className="scroll-mt-24 space-y-2 px-5 py-3 target:bg-red-50">
                  <div><b className="font-medium">{j.title}</b> · {j.cleaners?.full_name} · {dayFr(j.job_date)}</div>
                  <div className="rounded-md bg-red-50 p-3 text-xs text-red-900">{rep?.summary}{Array.isArray(rep?.remaining) && rep.remaining.length > 0 && <ul className="mt-1 list-disc pl-4">{rep.remaining.map((r: any, i: number) => <li key={i}><b>{r.zone}</b> {r.why}</li>)}</ul>}</div>
                  {ph.length > 0 && <div className="flex flex-wrap gap-2">{ph.slice(-8).map((p) => <a key={p.id} href={`/api/nettoyeurs/photo/${p.id}`} target="_blank" rel="noreferrer"><img src={`/api/nettoyeurs/photo/${p.id}`} alt={`Photo ${p.kind}`} className="h-16 w-16 rounded-lg border object-cover" /></a>)}</div>}
                  {j.control_intervention_id ? <span className="text-xs text-muted-foreground">Contrôle sur place demandé à un agent.</span> : (
                    <form action={sendControlAction.bind(null, j.id)} className="flex flex-wrap items-center gap-2"><Select name="staff_id" required defaultValue="" className="h-9 w-48"><option value="" disabled>Agent à envoyer…</option>{staffList.map((x) => <option key={x.id} value={x.id}>{x.full_name}</option>)}</Select><Button size="sm" variant="outline">Envoyer quelqu&apos;un vérifier sur place</Button></form>
                  )}
                </li>); })}</ul>
            </Card>
          )}
          <Card>
            <CardHeader><CardTitle>Demandes publiées</CardTitle></CardHeader>
            {!J.filter((j) => j.status !== "a_verifier").length ? <Empty>Aucune demande publiée.</Empty> : (
              <ul className="divide-y text-sm">{J.filter((j) => j.status !== "a_verifier").map((j) => (
                <li key={j.id} className="flex flex-wrap items-center gap-3 px-5 py-2.5">
                  <span className="min-w-0 flex-1"><b className="font-medium">{j.title}</b><span className="block text-xs text-muted-foreground">{dayFr(j.job_date)} · {slot(j.window_start, j.window_end)} · {j.clients?.name} · {j.city} · {eur(j.price_ht)} HT{j.cleaners?.full_name ? ` · ${j.cleaners.full_name}` : ""}{j.validated_by === "ia" ? " · validé par l'IA" : j.validated_by === "regles" ? " · validé par les règles" : ""}{j.arrived_at && j.status === "acceptee" ? " · sur place" : ""}{j.review_note ? ` · à reprendre : ${j.review_note}` : ""}</span></span>
                  <Badge tone={j.status === "ouverte" ? "blue" : j.status === "validee" ? "green" : j.status === "a_reprendre" ? "red" : "orange"}>{JOB_STATUS[j.status]}</Badge>
                  {["ouverte", "acceptee", "a_reprendre"].includes(j.status) && <ConfirmAction action={cancelJobAction.bind(null, j.id)} label="Retirer" size="sm" variant="ghost" title="Retirer ce ménage ?" description="Le ménage n'est plus proposé et le nettoyeur éventuel est prévenu en ne le voyant plus." confirmLabel="Retirer" />}
                </li>
              ))}</ul>
            )}
          </Card>
        </>
      )}

      {tab === "inscriptions" && (
        <Card>
          <CardHeader><CardTitle>Inscriptions à valider ({pending.length})</CardTitle><a href={`${origin}/nettoyeur/inscription`} className="text-xs font-semibold text-primary hover:underline" target="_blank" rel="noreferrer">Page d&apos;inscription à partager</a></CardHeader>
          {!pending.length ? <Empty>Aucune inscription en attente. Partagez la page d&apos;inscription pour recruter.</Empty> : (
            <ul className="divide-y text-sm">{pending.map((c) => (
              <li key={c.id} className="space-y-2 px-5 py-3">
                <div className="flex flex-wrap items-center gap-2"><b className="font-medium">{c.full_name}</b><span className="text-muted-foreground">{c.email}{c.phone ? ` · ${c.phone}` : ""}</span><Badge tone="gray">{({ etudiant: "Étudiant", auto_entrepreneur: "Auto-entrepreneur", entreprise: "Entreprise" } as Record<string, string>)[c.statut_pro]}</Badge></div>
                <div className="text-xs text-muted-foreground">Zone : {c.lat != null ? `${c.radius_km} km autour de ${c.postal_code ?? ""}` : `département ${c.departments.join(", ")}`}{c.city ? ` · ${c.city}` : ""} · SIRET : {c.siret ? <a className="inline-flex items-center gap-0.5 text-primary underline" href={`https://annuaire-entreprises.data.gouv.fr/etablissement/${c.siret}`} target="_blank" rel="noreferrer">{c.siret} <ExternalLink className="h-3 w-3" /></a> : <b className="text-amber-700">non renseigné (obligatoire pour être payé)</b>}</div>
                <div className="flex gap-2">
                  <ConfirmAction action={approveCleanerAction.bind(null, c.id)} label="Valider et envoyer le lien" size="sm" title={`Valider ${c.full_name} ?`} description="Vérifiez le SIRET (lien ci-dessus). Un lien personnel est créé et envoyé par e-mail." confirmLabel="Valider" />
                  <ConfirmAction action={setCleanerStatusAction.bind(null, c.id, "refuse")} label="Refuser" size="sm" variant="ghost" title="Refuser cette inscription ?" confirmLabel="Refuser" />
                </div>
              </li>
            ))}</ul>
          )}
        </Card>
      )}

      {tab === "nettoyeurs" && (
        <>
          {(() => {
            const paidBy = new Map<string, number>();
            for (const x of ((pay.data ?? []) as any[]).filter((q) => q.status === "paye")) paidBy.set(x.cleaner_id, (paidBy.get(x.cleaner_id) ?? 0) + Number(x.amount ?? 0));
            const online = active.filter((c) => c.status === "actif" && c.online).length, certified = active.filter((c) => c.certified_at).length;
            const idOk = active.filter((c) => ["verifie", "non_requis"].includes(c.identity_status)).length;
            const dueTotal = J.filter((j) => j.status === "validee" && !j.payout_id).reduce((t, j) => t + Number(j.cleaner_amount ?? 0), 0);
            const ID: Record<string, [string, "green" | "gray" | "orange" | "red"]> = { verifie: ["Identité vérifiée", "green"], non_requis: ["Identité non exigée", "gray"], en_cours: ["Identité en cours", "orange"], echec: ["Vérification échouée", "red"], a_verifier: ["Identité à vérifier", "orange"] };
            const ago = (iso: string | null) => { if (!iso) return "jamais"; const m = Math.round((Date.now() - Date.parse(iso)) / 60000); return m < 1 ? "à l'instant" : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : `il y a ${Math.round(m / 1440)} j`; };
            const STATUT: Record<string, string> = { etudiant: "Étudiant", auto_entrepreneur: "Auto-entrepreneur", entreprise: "Entreprise" };
            return (
              <>
                <div className="pce-card mb-5 grid grid-cols-2 divide-x divide-y rounded-xl border bg-card px-4 sm:grid-cols-4 sm:divide-y-0 sm:px-6">
                  <Stat label="Nettoyeurs actifs" value={String(active.filter((c) => c.status === "actif").length)} hint={online ? `${online} en ligne maintenant` : "aucun en ligne"} tone={online ? "ok" : undefined} href={href("carte")} />
                  <Stat label="Formés et certifiés" value={`${certified}/${active.length}`} hint={certified === active.length ? "tous prêts" : `${active.length - certified} à former`} tone={certified === active.length ? "ok" : "warn"} href={href("nettoyeurs")} />
                  <Stat label="Identité vérifiée" value={`${idOk}/${active.length}`} hint={idOk === active.length ? "tous contrôlés" : `${active.length - idOk} à contrôler`} tone={idOk === active.length ? "ok" : "warn"} href={href("nettoyeurs")} />
                  <Stat label="À payer" value={eur(dueTotal).replace(" €", "")} unit="€" hint={dueTotal ? "ménages validés non payés" : "rien en attente"} href={href("paiements")} />
                </div>
                {!active.length ? <Card><Empty>Aucun nettoyeur actif.</Empty></Card> : (
                  <div className="page-enter grid gap-4 lg:grid-cols-2">{active.map((c) => {
                    const mine = J.filter((j) => j.cleaner_id === c.id), done = mine.filter((j) => j.status === "validee").length;
                    const todo = mine.filter((j) => ["acceptee", "a_reprendre"].includes(j.status) && j.job_date >= today).length, review = mine.filter((j) => j.status === "a_verifier").length;
                    const due = mine.filter((j) => j.status === "validee" && !j.payout_id).reduce((t, j) => t + Number(j.cleaner_amount ?? 0), 0), paid = paidBy.get(c.id) ?? 0;
                    const [idLabel, idTone] = ID[c.identity_status] ?? ID.a_verifier;
                    const issues = [!c.certified_at && "formation à terminer", !["verifie", "non_requis"].includes(c.identity_status) && "identité à vérifier", !c.iban && "IBAN manquant", !c.siret && "SIRET manquant"].filter(Boolean) as string[];
                    return (
                      <article key={c.id} className="pce-card flex flex-col gap-4 rounded-xl border bg-card p-5">
                        <header className="flex items-start gap-3.5">
                          <span className="relative shrink-0">
                            {c.avatar ? <img src={`data:image/jpeg;base64,${c.avatar}`} alt="" className="h-14 w-14 rounded-full object-cover" /> : <Avatar name={String(c.full_name)} className="!h-14 !w-14 !text-lg !font-semibold" />}
                            {c.online && c.status === "actif" && <span className="absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full border-2 border-card bg-emerald-500" title="En ligne" />}
                          </span>
                          <div className="min-w-0 flex-1">
                            <h3 className="truncate text-[17px] font-semibold leading-tight">{c.full_name}</h3>
                            <p className="mt-0.5 text-xs text-muted-foreground">{STATUT[c.statut_pro] ?? "Indépendant"} · inscrit le {formatDate(c.created_at)} · vu {ago(c.last_seen_at)}</p>
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {c.status === "suspendu" && <Badge tone="red">Suspendu</Badge>}
                              {c.certified_at ? <Badge tone="green">Certifié · {c.training_score} %</Badge> : <Badge tone="orange">Formation à faire</Badge>}
                              <Badge tone={idTone}>{idLabel}</Badge>
                              {c.lave_linge ? <Badge tone="blue">Linge en laverie</Badge> : null}
                            </div>
                          </div>
                        </header>
                        <dl className="grid grid-cols-3 gap-x-4 gap-y-3 text-sm">
                          <div><dt className="text-xs text-muted-foreground">SIRET</dt><dd className="font-medium">{c.siret ? <a className="inline-flex items-center gap-0.5 text-primary hover:underline" href={`https://annuaire-entreprises.data.gouv.fr/etablissement/${c.siret}`} target="_blank" rel="noreferrer">{c.siret} <ExternalLink className="h-3 w-3" /></a> : <b className="text-amber-700">manquant</b>}</dd><dd className="text-xs text-muted-foreground">{({ etudiant: "Étudiant", auto_entrepreneur: "Auto-entrepreneur", entreprise: "Entreprise" } as Record<string, string>)[c.statut_pro] ?? "Indépendant"}</dd></div>
                          <div><dt className="text-xs text-muted-foreground">Argent</dt><dd className="num font-medium">{eur(due)} <span className="text-xs font-normal text-muted-foreground">à payer</span></dd><dd className="num text-xs text-muted-foreground">{eur(paid)} déjà versés · IBAN {c.iban ? "✓" : <b className="text-amber-700">manquant</b>}</dd></div>
                          <div><dt className="text-xs text-muted-foreground">Linge</dt><dd className="font-medium">{c.lave_linge ? "Laverie auto : oui" : "Pas de laverie"}</dd>{c.lave_linge_note ? <dd className="text-xs text-muted-foreground">{c.lave_linge_note}</dd> : null}</div>
                        </dl>
                        <details className="group rounded-lg border border-border/70 px-3 py-2 text-sm">
                          <summary className="flex cursor-pointer list-none items-center justify-between text-[13px] font-medium text-muted-foreground hover:text-foreground">Secteur, contact, activité, formations<span className="text-primary group-open:hidden">Afficher</span></summary>
                          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
                          <div><dt className="text-xs text-muted-foreground">Secteur</dt><dd className="font-medium">{c.lat != null ? `${c.radius_km} km autour de ${c.city ?? c.postal_code}` : `Dép. ${c.departments.join(", ")}`}</dd><dd className="text-xs text-muted-foreground">{c.postal_code ?? ""}{c.lat == null ? " · adresse non localisée" : ""}</dd></div>
                          <div><dt className="text-xs text-muted-foreground">Contact</dt><dd className="font-medium">{c.phone ? <a className="hover:underline" href={`tel:${c.phone}`}>{c.phone}</a> : <b className="text-amber-700">pas de téléphone</b>}</dd><dd className="truncate text-xs text-muted-foreground"><a className="hover:underline" href={`mailto:${c.email}`}>{c.email}</a></dd></div>
                          <div><dt className="text-xs text-muted-foreground">Activité (30 jours)</dt><dd className="font-medium">{done} validé{done > 1 ? "s" : ""} · {todo} à faire</dd>{review > 0 && <dd className="text-xs text-amber-700">{review} à vérifier par vous</dd>}</div>
                          </dl>
                        <div className="mt-3 flex flex-wrap gap-1.5 text-xs">{training(c.id).map((t) => <span key={t.label} className={`rounded-full px-2 py-0.5 font-medium ${t.passed ? "bg-emerald-50 text-emerald-700" : t.tries ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-500"}`}>{t.label} : {t.tries ? `${t.best} %${t.passed ? " ✓" : " ✗"} · ${t.tries} essai${t.tries > 1 ? "s" : ""}` : "pas commencé"}</span>)}{c.certified_at && <span className="py-0.5 text-muted-foreground">Certificat {c.certificate_no}</span>}</div>
                        </details>
                        {issues.length > 0 && c.status === "actif" && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">À régler avant de lui confier des ménages : {issues.join(", ")}.</p>}
                        <footer className="mt-auto flex flex-wrap gap-2 border-t pt-3">
                          <form action={setCleanerLaundryAction.bind(null, c.id, !c.lave_linge)}><Button size="sm" variant="outline">{c.lave_linge ? "Ne lave plus le linge" : "Peut laver en laverie"}</Button></form>
                          {c.status === "actif" ? (<>
                            <ConfirmAction action={renewCleanerLinkAction.bind(null, c.id)} label="Nouveau lien" size="sm" variant="outline" title="Créer un nouveau lien ?" description="L'ancien lien cesse de fonctionner. Le nouveau est envoyé par e-mail et affiché ici une fois." confirmLabel="Créer" />
                            <ConfirmAction action={setCleanerStatusAction.bind(null, c.id, "suspendu")} label="Suspendre" size="sm" variant="ghost" title={`Suspendre ${c.full_name} ?`} description="Son lien est coupé et ses ménages à venir non commencés sont remis en ligne." confirmLabel="Suspendre" />
                          </>) : <ConfirmAction action={setCleanerStatusAction.bind(null, c.id, "actif")} label="Réactiver" size="sm" variant="outline" title="Réactiver ce compte ?" description="Un nouveau lien devra lui être envoyé." confirmLabel="Réactiver" />}
                        </footer>
                      </article>
                    );
                  })}</div>
                )}
                <div className="mb-4" />
              </>
            );
          })()}
          <Card>
            <CardHeader><CardTitle>Favoris des propriétaires</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="text-muted-foreground">Un favori voit d&apos;abord les ménages de ce propriétaire, pendant {S?.priority_minutes ?? 120} minutes, avant tout le monde.</p>
              <form action={toggleFavoriteAction} className="flex flex-wrap items-end gap-2">
                <Field label="Propriétaire"><Select name="client_id" required defaultValue="" className="h-9 w-56"><option value="" disabled>Choisir…</option>{((clients.data ?? []) as any[]).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
                <Field label="Nettoyeur favori"><Select name="cleaner_id" required defaultValue="" className="h-9 w-56"><option value="" disabled>Choisir…</option>{active.filter((c) => c.status === "actif").map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}</Select></Field>
                <Button size="sm">Ajouter</Button>
              </form>
              {!((fav.data ?? []) as any[]).length ? <p className="text-muted-foreground">Aucun favori pour le moment.</p> : (
                <ul className="divide-y rounded-lg border">{((fav.data ?? []) as any[]).map((f) => (
                  <li key={`${f.cleaner_id}${f.client_id}`} className="flex items-center justify-between gap-3 px-3 py-2"><span><b className="font-medium">{f.clients?.name}</b> → {f.cleaners?.full_name}</span>
                    <form action={toggleFavoriteAction}><input type="hidden" name="cleaner_id" value={f.cleaner_id} /><input type="hidden" name="client_id" value={f.client_id} /><input type="hidden" name="remove" value="1" /><Button size="sm" variant="ghost">Retirer</Button></form></li>
                ))}</ul>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {tab === "draps" && (() => {
        const runsOpen = linenRuns.filter((r) => r.status !== "fait" && r.cleaning_jobs?.status !== "annulee");
        const runsDue = runsOpen.filter((r) => r.due_date <= today), washNow = linenRows.filter((l) => ["depose", "lave"].includes(l.status));
        const STEPS = ["a_deposer", "depose", "lave", "renvoye", "recupere", "remis"];
        const rel = (d: string) => (d === today ? "Aujourd'hui" : d < today ? `En retard (${dayFr(d)})` : dayFr(d));
        const todoCount = runsDue.length + lowStock.length + washNow.length;
        return (
        <div className="page-enter space-y-4">
          <section className="pce-card rounded-xl border bg-card p-5">
            <h2 className="text-[17px] font-semibold">Comment ça marche</h2>
            <ol className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
              <li className="rounded-lg bg-secondary/60 p-3"><b className="block">1 · Avant le ménage</b><span className="text-muted-foreground">Un livreur dépose les draps propres au logement. C&apos;est une « tournée de livraison ».</span></li>
              <li className="rounded-lg bg-secondary/60 p-3"><b className="block">2 · Après le ménage</b><span className="text-muted-foreground">Le linge sale est récupéré (tournée « récupération ») ou envoyé en lavage par le nettoyeur.</span></li>
              <li className="rounded-lg bg-secondary/60 p-3"><b className="block">3 · Lavage et retour</b><span className="text-muted-foreground">Lavé, renvoyé, remis en place : vous suivez chaque étape et le stock se met à jour tout seul.</span></li>
            </ol>
          </section>

          <div className="pce-card grid grid-cols-2 divide-x divide-y rounded-xl border bg-card px-4 sm:grid-cols-4 sm:divide-y-0 sm:px-6">
            <Stat label="Tournées à faire" value={String(runsOpen.length)} hint={runsDue.length ? `${runsDue.length} pour aujourd'hui ou en retard` : "rien d'urgent"} tone={runsDue.length ? "warn" : "ok"} href="#tournees" />
            <Stat label="Linge en lavage" value={String(linenOpen.length)} hint={washNow.length ? `${washNow.length} à faire avancer` : "suivi à jour"} tone={washNow.length ? "warn" : undefined} href="#lavage" />
            <Stat label="Logements à réapprovisionner" value={String(lowStock.length)} hint={lowStock.length ? "pas assez de linge propre" : "stock suffisant"} tone={lowStock.length ? "err" : "ok"} href="#stock" />
            <Stat label="Livreurs actifs" value={String(couriers.filter((k) => k.active).length)} hint={couriers.length ? "voir plus bas" : "aucun : ajoutez-en un"} tone={couriers.length ? undefined : "warn"} href="#livreurs" />
          </div>

          <section className={`pce-card rounded-xl border p-5 ${todoCount ? "border-amber-300 bg-amber-50/50" : "bg-card"}`}>
            <h2 className="text-[17px] font-semibold">{todoCount ? `À faire maintenant (${todoCount})` : "Tout est à jour ✓"}</h2>
            {todoCount > 0 ? (
              <ul className="mt-3 space-y-2 text-sm">
                {runsDue.map((r) => <li key={r.id}><a href="#tournees" className="font-medium hover:underline">{r.kind === "livraison" ? "Livrer le linge propre" : "Récupérer le linge sale"}</a> · {r.cleaning_jobs?.title} · <span className="text-red-700">{rel(r.due_date)}</span>{r.linen_couriers?.full_name ? "" : " · aucun livreur assigné"}</li>)}
                {lowStock.map((l) => <li key={l.id}><a href="#stock" className="font-medium hover:underline">{l.name}</a> : {l.linen_clean} parure{l.linen_clean > 1 ? "s" : ""} propre{l.linen_clean > 1 ? "s" : ""} pour {l.linen_per_stay} nécessaire{l.linen_per_stay > 1 ? "s" : ""} par séjour</li>)}
                {washNow.map((l) => <li key={l.id}><a href="#lavage" className="font-medium hover:underline">{l.cleaning_jobs?.title}</a> : {l.status === "depose" ? "linge déposé, à marquer comme lavé" : "linge lavé, à marquer comme renvoyé"}</li>)}
              </ul>
            ) : <p className="mt-1 text-sm text-muted-foreground">Aucune tournée en retard, aucun stock bas, aucun lavage en attente de votre part.</p>}
          </section>

          <Card id="tournees" className="scroll-mt-24">
            <CardHeader><CardTitle>Tournées ({runsOpen.length} à faire)</CardTitle></CardHeader>
            {!linenRuns.length ? <Empty>{couriers.length ? "Aucune tournée : elles se créent avec les ménages publiés." : "Ajoutez un livreur (en bas de page) pour que les tournées se créent avec les ménages."}</Empty> : (
              <ul className="divide-y text-sm">{linenRuns.filter((r) => r.cleaning_jobs?.status !== "annulee").map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-base ${r.kind === "livraison" ? "bg-blue-50" : "bg-orange-50"}`}>{r.kind === "livraison" ? "📦" : "🧺"}</span>
                  <span className="min-w-0 flex-1"><b className="font-medium">{r.kind === "livraison" ? "Livrer le linge propre" : "Récupérer le linge sale"}</b> · {r.cleaning_jobs?.title}<span className="block text-xs text-muted-foreground">{r.status === "fait" ? `Fait${r.done_at ? ` le ${formatDate(r.done_at)}` : ""}` : rel(r.due_date)} · {r.cleaning_jobs?.city ?? ""}{r.linen_couriers?.full_name ? ` · ${r.linen_couriers.full_name}` : " · aucun livreur pour l'instant"}</span></span>
                  <Badge tone={r.status === "fait" ? "green" : r.status === "en_route" ? "orange" : r.due_date <= today ? "red" : "blue"}>{r.status === "fait" ? "Fait" : r.status === "en_route" ? "En route" : "À faire"}</Badge>
                </li>
              ))}</ul>
            )}
          </Card>

          <Card id="stock" className={`scroll-mt-24 ${lowStock.length ? "border-red-300" : ""}`}>
            <CardHeader><CardTitle>Stock par logement{lowStock.length ? ` · ${lowStock.length} à réapprovisionner` : ""}</CardTitle></CardHeader>
            {!stock.length ? <Empty>Aucun logement : ajoutez-les dans Conciergerie pour suivre leur linge.</Empty> : (
              <ul className="divide-y text-sm">{stock.map((l) => {
                const need = Math.max(1, l.linen_per_stay), pct = Math.min(100, Math.round((l.linen_clean / need) * 100)), low = l.linen_per_stay > 0 && l.linen_clean < l.linen_per_stay;
                return (
                  <li key={l.id} className="px-5 py-3">
                    <form action={setListingLinenAction.bind(null, l.id)} className="flex flex-wrap items-end gap-3">
                      <span className="min-w-0 flex-1 basis-56"><b className="font-medium">{l.name}</b><span className="block text-xs text-muted-foreground">{l.clients?.name}</span>
                        {l.linen_per_stay > 0 && <span className="mt-1.5 block h-1.5 max-w-xs overflow-hidden rounded-full bg-secondary"><span className={`block h-full rounded-full ${low ? "bg-red-500" : "bg-emerald-500"}`} style={{ width: `${pct}%` }} /></span>}
                        <span className={`mt-1 block text-xs ${low ? "font-medium text-red-700" : "text-muted-foreground"}`}>{l.linen_per_stay > 0 ? (low ? `Pas assez de linge propre : ${l.linen_clean} pour ${l.linen_per_stay} par séjour` : `Suffisant : ${l.linen_clean} propre${l.linen_clean > 1 ? "s" : ""} pour ${l.linen_per_stay} par séjour`) : "Besoin par séjour non renseigné"}</span></span>
                      <label className="text-xs text-muted-foreground">Propres<Input name="linen_clean" type="number" min={0} max={200} defaultValue={l.linen_clean} className="mt-0.5 h-9 w-20" /></label>
                      <label className="text-xs text-muted-foreground">Sales<Input name="linen_dirty" type="number" min={0} max={200} defaultValue={l.linen_dirty} className="mt-0.5 h-9 w-20" /></label>
                      <label className="text-xs text-muted-foreground">Besoin par séjour<Input name="linen_per_stay" type="number" min={0} max={20} defaultValue={l.linen_per_stay} className="mt-0.5 h-9 w-24" /></label>
                      <Button size="sm" variant="outline">Enregistrer</Button>
                    </form>
                  </li>
                );
              })}</ul>
            )}
            <p className="px-5 pb-4 pt-2 text-xs text-muted-foreground">Le stock bouge tout seul : un ménage terminé retire les parures d&apos;un séjour du propre et les ajoute au sale ; le livreur ajoute ce qu&apos;il dépose et emporte le sale. Corrigez ici si besoin.</p>
          </Card>

          <Card id="lavage" className="scroll-mt-24">
            <CardHeader><CardTitle>Lavage des draps ({linenOpen.length} en cours)</CardTitle></CardHeader>
            {!linenRows.length ? <Empty>Aucun linge en lavage pour l&apos;instant : il apparaît quand un nettoyeur termine un ménage ou qu&apos;un livreur récupère le linge sale.</Empty> : (
              <ul className="divide-y text-sm">{linenRows.map((l) => { const idx = Math.max(0, STEPS.indexOf(l.status)); return (
                <li key={l.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <span className="min-w-0 flex-1 basis-56"><b className="font-medium">{l.cleaning_jobs?.title}</b><span className="block text-xs text-muted-foreground">{l.cleaning_jobs?.cleaners?.full_name} · {dayFr(l.cleaning_jobs?.job_date)}{l.method ? ` · ${l.method === "poste" ? "envoyé par la poste" : "par le livreur"}` : ""}{l.tracking ? ` · suivi ${l.tracking}` : ""}</span>
                    <span className="mt-1.5 flex items-center gap-1" aria-hidden>{STEPS.map((_, i) => <span key={i} className={`h-1.5 w-7 rounded-full ${i <= idx ? (l.status === "remis" ? "bg-emerald-500" : "bg-primary") : "bg-secondary"}`} />)}</span></span>
                  <Badge tone={l.status === "remis" ? "green" : l.status === "renvoye" || l.status === "recupere" ? "blue" : "orange"}>{LINEN_STEP[l.status]}</Badge>
                  {l.status === "depose" && <form action={setLinenStatusAction.bind(null, l.job_id, "lave")}><Button size="sm" variant="outline">Marquer lavé</Button></form>}
                  {l.status === "lave" && <form action={setLinenStatusAction.bind(null, l.job_id, "renvoye")}><Button size="sm" variant="outline">Marquer renvoyé</Button></form>}
                </li>); })}</ul>
            )}
          </Card>

          <Card>
            <CardHeader><CardTitle>Nettoyeurs qui lavent le linge en laverie ({cleaners.filter((c) => c.status === "actif" && c.lave_linge).length})</CardTitle></CardHeader>
            {!cleaners.filter((c) => c.status === "actif" && c.lave_linge).length ? <Empty>Personne pour l&apos;instant : chaque nettoyeur l&apos;indique dans son profil, ou activez-le depuis l&apos;onglet Nettoyeurs.</Empty> : <ul className="divide-y text-sm">{cleaners.filter((c) => c.status === "actif" && c.lave_linge).map((c) => <li key={c.id} className="px-5 py-2.5"><b className="font-medium">{c.full_name}</b><span className="block text-xs text-muted-foreground">{c.city ?? ""}{c.phone ? ` · ${c.phone}` : ""}{c.lave_linge_note ? ` · ${c.lave_linge_note}` : ""}</span></li>)}</ul>}
          </Card>
          <Card id="livreurs" className="scroll-mt-24">
            <CardHeader><CardTitle>Livreurs de linge ({couriers.filter((k) => k.active).length})</CardTitle></CardHeader>
            <div className="space-y-4 px-5 pb-5">
              <p className="text-sm text-muted-foreground">Le livreur a sa propre page : il voit ses tournées, appuie sur « Je pars », et le nettoyeur voit où il est. Dès qu&apos;un livreur existe, chaque ménage publié crée ses deux tournées.</p>
              {couriers.length > 0 && <ul className="divide-y rounded-lg border text-sm">{couriers.map((k) => (
                <li key={k.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${k.active ? "bg-emerald-500" : "bg-slate-300"}`} />
                  <span className="min-w-0 flex-1"><b className="font-medium">{k.full_name}</b><span className="block text-xs text-muted-foreground">{[k.phone, k.email].filter(Boolean).join(" · ") || "sans coordonnées"}{k.last_seen_at ? ` · position reçue le ${formatDate(k.last_seen_at)}` : ""}{k.active ? "" : " · désactivé"}</span></span>
                  <form action={renewCourierLinkAction.bind(null, k.id)}><Button size="sm" variant="outline">{k.active ? "Nouveau lien" : "Réactiver et envoyer un lien"}</Button></form>
                  {k.active && <ConfirmAction action={setCourierActiveAction.bind(null, k.id, false)} label="Désactiver" size="sm" variant="ghost" title="Désactiver ce livreur ?" description="Son lien cesse de fonctionner et ses tournées en cours redeviennent libres." confirmLabel="Désactiver" />}
                </li>
              ))}</ul>}
              <form action={createCourierAction} className="grid gap-3 sm:grid-cols-4">
                <Field label="Nom du livreur"><Input name="full_name" required minLength={2} /></Field>
                <Field label="Téléphone"><Input name="phone" inputMode="tel" /></Field>
                <Field label="E-mail (pour lui envoyer son lien)"><Input name="email" type="email" /></Field>
                <div className="flex items-end"><Button>Ajouter le livreur</Button></div>
              </form>
            </div>
          </Card>
        </div>
        );
      })()}

      {tab === "paiements" && (
        <>
          <Card className="mb-4">
            <CardHeader><CardTitle>À payer (ménages validés)</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              {!unpaid.size ? <p className="text-muted-foreground">Aucun ménage validé en attente de paiement.</p> : (
                <ul className="divide-y rounded-lg border">{[...unpaid.values()].map((u) => (
                  <li key={u.name} className="flex items-center justify-between gap-3 px-3 py-2"><span><b className="font-medium">{u.name}</b> · {u.n} ménage{u.n > 1 ? "s" : ""}{!u.iban && <b className="ml-2 text-amber-700">IBAN manquant</b>}</span><b className="num">{eur(u.sum)}</b></li>
                ))}</ul>
              )}
              <form action={createPayoutsAction} className="flex flex-wrap items-end gap-2">
                <Field label="Du"><Input name="start" type="date" defaultValue={lastMon} className="h-9" /></Field>
                <Field label="Au"><Input name="end" type="date" defaultValue={lastSun} className="h-9" /></Field>
                <Button size="sm" disabled={!unpaid.size}>Créer les paiements</Button>
                <span className="text-xs text-muted-foreground">Chaque début de semaine, ou en fin de mois : tous les ménages validés jusqu&apos;à la fin de la période sont regroupés.</span>
              </form>
            </CardContent>
          </Card>
          <Card className="mb-4">
            <CardHeader><CardTitle>Ajouter un paiement à la main</CardTitle></CardHeader>
            <CardContent>
              <form action={createManualPayoutAction} className="flex flex-wrap items-end gap-2">
                <Field label="Nettoyeur"><Select name="cleaner_id" required defaultValue="" className="h-9"><option value="" disabled>Choisir…</option>{cleaners.filter((x) => x.status === "actif").map((x) => <option key={x.id} value={x.id}>{x.full_name}</option>)}</Select></Field>
                <Field label="Montant (€)"><Input name="amount" type="number" step="0.01" min="0" required className="h-9" /></Field>
                <Field label="Date du ménage"><Input name="day" type="date" defaultValue={today} className="h-9" /></Field>
                <Button size="sm">Ajouter</Button>
                <span className="text-xs text-muted-foreground">Pour un ménage fait hors de l&apos;app ou un ajustement.</span>
              </form>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Paiements ({toPay.length} à régler)</CardTitle>{toPay.length > 0 && <a href="/api/nettoyeurs/virements" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"><Download className="h-3.5 w-3.5" /> Fichier de virements (CSV)</a>}</CardHeader>
            {!((pay.data ?? []) as any[]).length ? <Empty>Aucun paiement créé.</Empty> : (
              <ul className="divide-y text-sm">{((pay.data ?? []) as any[]).map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-3 px-5 py-2.5"><span className="min-w-0 flex-1"><b className="font-medium">{p.cleaners?.full_name}</b><span className="block text-xs text-muted-foreground">{formatDate(p.period_start)} → {formatDate(p.period_end)} · {p.jobs} ménage{p.jobs > 1 ? "s" : ""}{!p.cleaners?.iban && p.status === "a_payer" ? " · IBAN manquant" : ""}</span></span>
                  {p.invoice_no && <a href={`/api/nettoyeurs/factures/${p.id}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"><Download className="h-3.5 w-3.5" /> {p.invoice_no}</a>}
                  <b className="num">{eur(p.amount)}</b>
                  {p.status === "a_payer" ? <ConfirmAction action={markPayoutPaidAction.bind(null, p.id)} label="Marquer payé" size="sm" variant="outline" title="Marquer comme payé ?" description={`Confirmez que le virement de ${eur(p.amount)} à ${p.cleaners?.full_name} est parti.`} confirmLabel="Payé" /> : <Badge tone="green">Payé le {formatDate(p.paid_on)}</Badge>}</li>
              ))}</ul>
            )}
          </Card>
        </>
      )}

      {tab === "reglages" && S && (
        <Card>
          <CardHeader><CardTitle>Parts et créneau</CardTitle></CardHeader>
          <CardContent>
            <form action={saveMarketplaceSettingsAction} className="grid gap-3 sm:grid-cols-3">
              <Field label="Part du nettoyeur (%)" hint="Entre 50 et 90"><Input name="cleaner_pct" inputMode="decimal" defaultValue={S.cleaner_pct} /></Field>
              <Field label="Part de l'application (%)"><Input name="platform_pct" inputMode="decimal" defaultValue={S.platform_pct} /></Field>
              <Field label="Draps et logistique (%)" hint="Lavage, envoi, retour : les trois parts font 100 %"><Input name="logistics_pct" inputMode="decimal" defaultValue={S.logistics_pct} /></Field>
              <Field label="Début du créneau"><Input name="window_start" type="time" defaultValue={String(S.window_start).slice(0, 5)} /></Field>
              <Field label="Fin prévue"><Input name="window_end" type="time" defaultValue={String(S.window_end).slice(0, 5)} /></Field>
              <Field label="Fin au plus tard"><Input name="max_end" type="time" defaultValue={String(S.max_end).slice(0, 5)} /></Field>
              <Field label="Priorité aux favoris (minutes)" hint="0 = pas de priorité"><Input name="priority_minutes" inputMode="numeric" defaultValue={S.priority_minutes} /></Field>
              <Field label="Prix client : studio (€ HT)"><Input name="price_studio" inputMode="decimal" defaultValue={S.price_studio} /></Field>
              <Field label="2 pièces (€ HT)"><Input name="price_t2" inputMode="decimal" defaultValue={S.price_t2} /></Field>
              <Field label="3 pièces (€ HT)"><Input name="price_t3" inputMode="decimal" defaultValue={S.price_t3} /></Field>
              <Field label="Maison (€ HT)" className="sm:col-span-3"><Input name="price_maison" inputMode="decimal" defaultValue={S.price_maison} /></Field>
              <Field label="Mode de paye" className="sm:col-span-3"><Select name="pay_mode" defaultValue={S.pay_mode ?? "plancher"}><option value="horaire">Taux horaire fixe : paye = taux × durée prévue (part en % si la durée est inconnue)</option><option value="plancher">Plancher : le plus élevé entre la part en % et le taux × la durée prévue</option></Select></Field>
              <Field label="Taux horaire : Paris (€/h)" hint="Appliqué à la durée prévue du ménage, selon le mode de paye choisi"><Input name="hourly_floor_paris" inputMode="decimal" defaultValue={S.hourly_floor_paris} /></Field>
              <Field label="Taux horaire : ailleurs (€/h)"><Input name="hourly_floor_other" inputMode="decimal" defaultValue={S.hourly_floor_other} /></Field>
              <Field label="Taux horaire : bureaux (€/h)"><Input name="hourly_floor_office" inputMode="decimal" defaultValue={S.hourly_floor_office} /></Field>
              <div className="space-y-3 rounded-lg border p-4 sm:col-span-3">
                <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="rules_validate" defaultChecked={S.rules_validate} className="mt-1" /><span><b className="font-medium">Valider automatiquement par règles, sans IA</b> quand l&apos;analyse des photos est indisponible : le nettoyeur a pointé, coché toutes les tâches, envoyé assez de photos, est resté assez longtemps, et il a fait ses preuves. Sinon le ménage vous arrive avec la raison.</span></label>
                <div className="grid gap-3 sm:grid-cols-4">
                  <Field label="Photos minimum (avant et après)"><Input name="rules_min_photos" type="number" min={1} max={20} defaultValue={S.rules_min_photos ?? 2} /></Field>
                  <Field label="Minutes minimum sur place"><Input name="rules_min_minutes" type="number" min={0} max={600} defaultValue={S.rules_min_minutes ?? 30} /></Field>
                  <Field label="Période d'essai (ménages validés par vous)"><Input name="trust_jobs" type="number" min={0} max={100} defaultValue={S.trust_jobs ?? 3} /></Field>
                  <Field label="Contrôle au hasard : 1 ménage sur… (0 = jamais)"><Input name="spot_check_every" type="number" min={0} max={100} defaultValue={S.spot_check_every ?? 5} /></Field>
                </div>
              </div>
              <label className="block text-sm sm:col-span-3"><b className="font-medium">Pièces à photographier</b> (une par ligne). Utilisées quand le logement n&apos;a ni liste de pièces ni guide. Le nettoyeur prend une photo avant et une après de chacune.<textarea name="default_rooms" rows={5} defaultValue={((S.default_rooms ?? []) as string[]).join("\n")} className="mt-1 w-full rounded-md border p-3 text-sm" /></label>
              <label className="block text-sm sm:col-span-3"><b className="font-medium">Tâches à cocher par le nettoyeur</b> (une par ligne). Utilisées quand le logement n&apos;a pas de guide ; sinon ce sont les étapes du guide.<textarea name="default_checklist" rows={7} defaultValue={((S.default_checklist ?? []) as string[]).join("\n")} className="mt-1 w-full rounded-md border p-3 text-sm" /></label>
              <label className="flex items-start gap-2 text-sm sm:col-span-3"><input type="checkbox" name="auto_validate" defaultChecked={S.auto_validate} className="mt-1" /><span><b className="font-medium">Valider automatiquement</b> un ménage quand le contrôle des photos par l&apos;IA ne relève rien (et qu&apos;elle en est sûre) : le nettoyeur peut partir tout de suite. Décoché : vous validez chaque ménage vous-même. Dans tous les cas, l&apos;IA demande les reprises et vous voyez les cas douteux.</span></label>
              {"auto_accept_bookings" in S && <label className="flex items-start gap-2 text-sm sm:col-span-3"><input type="hidden" name="auto_accept_shown" value="1" /><input type="checkbox" name="auto_accept_bookings" defaultChecked={S.auto_accept_bookings} className="mt-1" /><span><b className="font-medium">Accepter automatiquement les réservations simples</b> du site : prix du barème, date à venir, aucune précision écrite par le client, et au moins un nettoyeur actif dans la zone. Le ménage part tout de suite chez les nettoyeurs et le client reçoit sa confirmation. Tout le reste (demande particulière, hors zone, contact réservé) attend toujours votre accord.</span></label>}
              <label className="flex items-start gap-2 text-sm sm:col-span-3"><input type="checkbox" name="auto_publish" defaultChecked={S.auto_publish} className="mt-1" /><span><b className="font-medium">Publier automatiquement</b> chaque ménage Airbnb / Booking dès la réservation (calendriers lus à l&apos;ouverture de l&apos;application nettoyeur, au plus toutes les 30 min, et chaque jour à 18 h) : il faut un prix et une adresse sur le logement.</span></label>
              <label className="flex items-start gap-2 text-sm sm:col-span-3"><input type="checkbox" name="auto_payout" defaultChecked={S.auto_payout} className="mt-1" /><span><b className="font-medium">Créer automatiquement les paiements</b> chaque lundi pour la semaine passée. Le virement reste à faire (ou à valider) par vous : je ne vire jamais d&apos;argent seul.</span></label>
              <label className="flex items-start gap-2 text-sm sm:col-span-3"><input type="checkbox" name="require_photos" defaultChecked={S.require_photos} className="mt-1" /><span><b className="font-medium">Exiger une photo avant et une photo après</b> pour terminer un ménage.</span></label>
              <p className="text-xs text-muted-foreground sm:col-span-3">Contrôle des photos par l&apos;IA : {aiConfigured() ? "activé." : "pas encore activé (clé ANTHROPIC_API_KEY manquante dans Vercel). Sans clé, les photos arrivent chez vous sans analyse."}</p>
              <div className="sm:col-span-3"><Button>Enregistrer</Button> <span className="ml-2 text-xs text-muted-foreground">S&apos;applique aux prochains ménages publiés ; ceux déjà publiés gardent leurs montants.</span></div>
            </form>
          </CardContent>
        </Card>
      )}
      <p className="mt-6 max-w-3xl text-xs text-muted-foreground">Les nettoyeurs travaillent en indépendants : ils choisissent leurs ménages et n&apos;ont ni horaires ni méthode imposés. Faites relire les conditions par votre expert-comptable avant les premiers paiements réels.</p>
    </>
  );
}
