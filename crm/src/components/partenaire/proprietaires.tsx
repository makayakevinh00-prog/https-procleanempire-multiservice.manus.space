import { UserPlus, Link2 } from "lucide-react";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { LiveTracking } from "@/components/live/live-map";
import { AgendaCard, type Plan } from "@/components/partenaire/planning";
import { PlanningGrid } from "@/components/partenaire/planning-grid";
import { dayFr } from "@/lib/cleaner-ui";
import type { LiveJob } from "@/lib/live";
import { partnerOwnerActiveAction, partnerOwnerInviteAction, partnerOwnerListingsAction, partnerOwnerNewLinkAction } from "@/app/actions/nettoyeur";

export type Owners = { listings: { id: string; name: string }[]; owners: { id: string; name: string; email: string; active: boolean; link_at: string | null; listings: { id: string; name: string }[] }[] };
export type OwnerView = { today: string; listings: { id: string; name: string; city: string | null }[]; stays: { l: string; in: string; out: string }[]; jobs: { id: string; l: string; listing: string; date: string; status: string; cleaner: string | null; arrived: boolean; ai_status: string | null; summary: string | null }[]; kpi: { done_month: number; redo_month: number } };
const inp = "h-10 w-full rounded-lg border border-border bg-white px-3 text-[14px]";
const STATUS: Record<string, string> = { ouverte: "Recherche d'un nettoyeur", acceptee: "Nettoyeur trouvé", a_verifier: "En contrôle", a_reprendre: "À reprendre", validee: "Fait et contrôlé" };

/** Onglet « Propriétaires » de la conciergerie : inviter, choisir les logements, couper l'accès, renvoyer le lien. */
export function OwnersView({ token, data }: { token: string; data: Owners }) {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><UserPlus className="h-4 w-4 text-primary" />Inviter un propriétaire</CardTitle></CardHeader>
        {!data.listings.length ? <p className="p-5 text-sm text-muted-foreground">Ajoutez d&apos;abord un logement.</p> : (
          <form action={partnerOwnerInviteAction.bind(null, token)} className="grid gap-3 p-5 sm:grid-cols-2">
            <label className="block"><span className="mb-1 block text-[13px] font-medium">Nom *</span><input name="name" required minLength={2} className={inp} /></label>
            <label className="block"><span className="mb-1 block text-[13px] font-medium">E-mail *</span><input name="email" type="email" required className={inp} /></label>
            <div role="group" aria-label="Ses logements" className="sm:col-span-2"><p className="text-[13px] font-medium">Ses logements *</p>
              <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">{data.listings.map((l) => <label key={l.id} className="flex items-center gap-2"><input type="checkbox" name="listings" value={l.id} />{l.name}</label>)}</div></div>
            <button className="h-11 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground sm:col-span-2">Inviter par e-mail</button>
            <p className="text-xs text-muted-foreground sm:col-span-2">Il reçoit un lien personnel, à votre marque. Son espace est en lecture seule : ménages, suivi en direct, arrivées et départs. Il ne voit ni vos tarifs, ni vos nettoyeurs, ni leurs coordonnées.</p>
          </form>
        )}
      </Card>
      <div>
        <h2 className="mb-3 text-[15px] font-semibold tracking-tight">Mes propriétaires ({data.owners.length})</h2>
        {!data.owners.length ? <Card><p className="p-6 text-center text-sm text-muted-foreground">Aucun propriétaire invité pour l&apos;instant.</p></Card> : (
          <div className="grid gap-4 xl:grid-cols-2">{data.owners.map((o) => (
            <Card key={o.id}>
              <div className="space-y-3 p-5">
                <div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="truncate text-[16px] font-semibold">{o.name}</div><div className="truncate text-xs text-muted-foreground">{o.email}</div></div><Badge tone={o.active ? "green" : "red"}>{o.active ? "Accès actif" : "Accès coupé"}</Badge></div>
                <form action={partnerOwnerListingsAction.bind(null, token, o.id)} className="space-y-2">
                  <div className="text-[13px] font-medium">Logements visibles</div>
                  <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm">{data.listings.map((l) => <label key={l.id} className="flex items-center gap-2"><input type="checkbox" name="listings" value={l.id} defaultChecked={o.listings.some((x) => x.id === l.id)} />{l.name}</label>)}</div>
                  <button className="h-9 rounded-lg border border-primary px-3 text-[13px] font-semibold text-primary">Enregistrer</button>
                </form>
                <div className="flex flex-wrap gap-2 border-t border-border/60 pt-3">
                  <form action={partnerOwnerNewLinkAction.bind(null, token, o.id)}><button className="flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-[13px] font-medium"><Link2 className="h-3.5 w-3.5" />Renvoyer un nouveau lien</button></form>
                  <form action={partnerOwnerActiveAction.bind(null, token, o.id, !o.active)}><button className="h-9 rounded-lg border border-border px-3 text-[13px] font-medium">{o.active ? "Couper l'accès" : "Rétablir l'accès"}</button></form>
                </div>
              </div>
            </Card>))}</div>
        )}
      </div>
    </div>
  );
}

const toPlan = (v: OwnerView): Plan => ({
  today: v.today, days: 30, listings: v.listings.map((l) => ({ id: l.id, name: l.name })), stays: v.stays.map((s) => ({ ...s, src: "" })), blocks: [],
  jobs: v.jobs.map((j) => ({ id: j.id, l: j.l, date: j.date, status: j.status, has_cleaner: !!j.cleaner, arrived: j.arrived })),
  alerts: { unassigned: [], redo: [], tight: [] }, kpi: { done_month: v.kpi.done_month, redo_month: v.kpi.redo_month, cost_month: 0, avg_minutes: null, occupancy_pct: null, by_listing: [] }
});

/** Espace du propriétaire invité (lecture seule). */
export function OwnerSpace({ token, view, data, live, name }: { token: string; view: string; data: OwnerView; live: LiveJob[]; name: string }) {
  const plan = toPlan(data);
  const upcoming = data.jobs.filter((j) => j.date >= data.today && j.status !== "validee").sort((a, b) => a.date.localeCompare(b.date));
  const past = data.jobs.filter((j) => j.date < data.today || j.status === "validee");
  const row = (j: OwnerView["jobs"][number]) => (
    <li key={j.id} className="px-6 py-3 text-sm">
      <div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="truncate font-semibold">{j.listing}</div><div className="text-[13px] text-muted-foreground">{j.date === data.today ? "Aujourd'hui" : dayFr(j.date)}{j.cleaner ? ` · ${j.cleaner}` : ""}</div></div><Badge tone={j.status === "validee" ? "green" : j.status === "a_reprendre" ? "red" : j.status === "ouverte" ? "orange" : "blue"}>{STATUS[j.status] ?? j.status}</Badge></div>
      {j.status === "validee" && j.summary && j.ai_status === "ok" && <p className="mt-1 text-[13px] text-muted-foreground">Contrôle : {j.summary}</p>}
    </li>);
  if (view === "menages") return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card><CardHeader><CardTitle>À venir et en cours ({upcoming.length})</CardTitle></CardHeader>{!upcoming.length ? <p className="p-6 text-sm text-muted-foreground">Aucun ménage prévu.</p> : <ul className="divide-y divide-border/60">{upcoming.map(row)}</ul>}</Card>
      <Card><CardHeader><CardTitle>Faits (45 derniers jours)</CardTitle></CardHeader>{!past.length ? <p className="p-6 text-sm text-muted-foreground">Aucun ménage terminé pour l&apos;instant.</p> : <ul className="divide-y divide-border/60">{past.map(row)}</ul>}</Card>
    </div>
  );
  return (
    <div className="space-y-4">
      <p className="text-[15px] text-muted-foreground">Bonjour {name.split(" ")[0]}. Voici l&apos;état de vos logements : {data.kpi.done_month} ménage{data.kpi.done_month > 1 ? "s" : ""} fait{data.kpi.done_month > 1 ? "s" : ""} ce mois-ci{data.kpi.redo_month ? `, ${data.kpi.redo_month} à reprendre` : ""}.</p>
      {live.length > 0 && <div><h2 className="mb-2 text-[15px] font-semibold">En direct aujourd&apos;hui</h2><LiveTracking mode="owner" token={token} initial={live} /></div>}
      <div className="grid gap-4 xl:grid-cols-2"><AgendaCard plan={plan} /><Card><CardHeader><CardTitle>Prochains ménages</CardTitle></CardHeader>{!upcoming.length ? <p className="p-6 text-sm text-muted-foreground">Aucun ménage prévu.</p> : <ul className="divide-y divide-border/60">{upcoming.slice(0, 5).map(row)}</ul>}</Card></div>
      <PlanningGrid plan={plan} />
    </div>
  );
}
