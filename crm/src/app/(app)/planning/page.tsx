import Link from "next/link";
import { ChevronLeft, ChevronRight, CalendarPlus, Check, X, RotateCcw, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { loadServices } from "@/lib/services";
import { num } from "@/lib/data";
import { addDays, monthBounds, monthLabel, monthOf, parisToday, isoWeekday } from "@/lib/domain/dates";
import { PageHeader, Empty } from "@/components/crm/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Badge, ReservedBadge } from "@/components/ui/badge";
import { addInterventionAction, deleteInterventionAction, generateFromContractsAction, markPastDoneAction, setInterventionStatusAction } from "@/app/actions/planning";
import { statusByName } from "@/lib/employment";
import { formatEUR } from "@/lib/utils";
import { AgendaView } from "@/components/crm/agenda-view";
import type { AgendaEvent } from "@/lib/domain/agenda";

const longDay = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" });
const pad = (n: number) => String(n).padStart(2, "0");
/** Fin d'un passage : heure de début + durée (1 h par défaut). */
const endOf = (date: string, time: string, hours: number) => {
  const d = new Date(Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10), +time.slice(0, 2), +time.slice(3, 5)) + hours * 3_600_000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
};
const DAYS = ["", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
const shift = (month: string, n: number) => {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};

export default async function PlanningPage({ searchParams }: { searchParams: { voir?: string; mois?: string; semaine?: string; client?: string; filtre?: string; agent?: string } }) {
  const today = parisToday();
  const weekParam = /^\d{4}-\d{2}-\d{2}$/.test(searchParams.semaine ?? "") ? searchParams.semaine! : null;
  const month = /^\d{4}-\d{2}$/.test(searchParams.mois ?? "") ? searchParams.mois! : weekParam ? monthOf(addDays(weekParam, 4 - isoWeekday(weekParam))) : monthOf(today);
  const { start, end } = monthBounds(month);
  // Semaine affichée dans la grille : celle demandée, sinon la semaine en cours, sinon la première du mois.
  const anchor = weekParam ?? (today >= start && today <= end ? today : start);
  const monday = addDays(anchor, 1 - isoWeekday(anchor));
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const supabase = createClient();
  // Filtres issus des compteurs de l'accueil : ils ignorent le mois affiché.
  const filtre = ["a_confirmer", "sans_intervenant", "non_facturees"].includes(searchParams.filtre ?? "") ? searchParams.filtre : undefined;
  let q = supabase.from("interventions").select("*, clients(id, name, is_reserved)")
    .order("scheduled_date").order("start_time", { nullsFirst: false });
  if (filtre === "a_confirmer") q = q.eq("status", "planifie").lte("scheduled_date", today).is("invoice_id", null);
  else if (filtre === "sans_intervenant") q = q.eq("status", "planifie").is("assignee", null).gte("scheduled_date", today).lte("scheduled_date", addDays(today, 7));
  else if (filtre === "non_facturees") q = q.eq("status", "realise").eq("billable", true).is("invoice_id", null).lt("scheduled_date", `${monthOf(today)}-01`);
  else q = q.gte("scheduled_date", start).lte("scheduled_date", end);
  if (searchParams.client) q = q.eq("client_id", searchParams.client);
  if (searchParams.agent === "aucun") q = q.is("staff_id", null).is("assignee", null);
  else if (searchParams.agent && /^[0-9a-f-]{36}$/i.test(searchParams.agent)) q = q.eq("staff_id", searchParams.agent);
  let wq = supabase.from("interventions").select("id, title, scheduled_date, start_time, duration_hours, site_address, assignee, clients(name)")
    .gte("scheduled_date", monday).lt("scheduled_date", addDays(monday, 7)).neq("status", "annule");
  if (searchParams.client) wq = wq.eq("client_id", searchParams.client);
  if (searchParams.agent === "aucun") wq = wq.is("staff_id", null).is("assignee", null);
  else if (searchParams.agent && /^[0-9a-f-]{36}$/i.test(searchParams.agent)) wq = wq.eq("staff_id", searchParams.agent);
  const [{ data: rows, error }, { data: weekRows }, { data: clients }, services, { data: staffList }] = await Promise.all([
    q, wq, supabase.from("clients").select("id, name, is_reserved").neq("status", "inactif").order("name"), loadServices(supabase),
    supabase.from("staff").select("id, full_name, employment").eq("active", true).order("full_name")
  ]);
  if (error) throw new Error(error.message);

  const items = (rows ?? []) as any[];
  const byDay = new Map<string, any[]>();
  for (const i of items) byDay.set(i.scheduled_date, [...(byDay.get(i.scheduled_date) ?? []), i]);
  const active = items.filter((i) => i.status !== "annule");
  const toConfirm = items.filter((i) => i.status === "planifie" && i.scheduled_date <= today && !i.invoice_id).length;
  const hours = active.reduce((a, i) => a + num(i.duration_hours), 0);
  const billable = active.filter((i) => i.billable && i.unit_price_ht != null).reduce((a, i) => a + num(i.unit_price_ht) * num(i.quantity), 0);
  // Prestations « au passage » du mois (hors forfait mensuel), regroupées par client : ce que chacun doit, et ce qui est déjà facturé.
  const perVisit = active.filter((i) => i.billable && i.unit_price_ht != null);
  const owed = [...perVisit.reduce((m, i) => {
    const k = i.client_id as string, amt = num(i.unit_price_ht) * num(i.quantity);
    const c = m.get(k) ?? { id: k, name: i.clients?.name ?? "Client", reserved: !!i.clients?.is_reserved, count: 0, total: 0, done: 0, invoiced: 0 };
    c.count += 1; c.total += amt; if (i.invoice_id) c.invoiced += amt; else if (i.status === "realise" || i.scheduled_date <= today) c.done += amt;
    return m.set(k, c);
  }, new Map<string, { id: string; name: string; reserved: boolean; count: number; total: number; done: number; invoiced: number }>()).values()].sort((a, b) => b.total - a.total);
  const weekEvents: AgendaEvent[] = ((weekRows ?? []) as any[]).map((m) => {
    const time = m.start_time ? String(m.start_time).slice(0, 5) : null;
    return { id: `p-${m.id}`, title: [m.clients?.name, m.title].filter(Boolean).join(" · "), start: `${m.scheduled_date}T${time ?? "00:00"}`,
      end: endOf(m.scheduled_date, time ?? "00:00", time ? num(m.duration_hours) || 1 : 24), allDay: !time, kind: "operationnel" as const, source: "Passages",
      location: [m.site_address, m.assignee].filter(Boolean).join(" · ") || null, href: `/missions/${m.id}` };
  }).sort((a, b) => a.start.localeCompare(b.start));
  const keep = `${searchParams.client ? `&client=${searchParams.client}` : ""}${searchParams.agent ? `&agent=${searchParams.agent}` : ""}`;
  const weekHref = (m: string) => `/planning?semaine=${m}${keep}`;
  const showOwed = searchParams.voir === "passage";
  const nav = (m: string, agent: string | undefined = searchParams.agent) => `/planning?mois=${m}${searchParams.client ? `&client=${searchParams.client}` : ""}${agent ? `&agent=${agent}` : ""}`;

  const { data: cl } = await supabase.from("cleaners").select("full_name, statut_pro");
  const statuses = statusByName((staffList ?? []) as any[], (cl ?? []) as any[]);
  const dayCard = ([day, list]: [string, any[]]) => (
            <Card key={day} className={day === today ? "border-primary" : ""}>
              <CardHeader className="py-2"><CardTitle className="capitalize">{DAYS[isoWeekday(day)]} {day.slice(8, 10)}/{day.slice(5, 7)}{day === today && <Badge tone="blue" className="ml-2">aujourd&apos;hui</Badge>}</CardTitle></CardHeader>
              <ul className="divide-y">
                {list.map((i) => (
                  <li key={i.id} className={`flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-2.5 text-sm ${i.status === "annule" ? "opacity-50" : ""}`}>
                    <span className="w-14 shrink-0 text-muted-foreground">{i.start_time ? String(i.start_time).slice(0, 5) : "—"}</span>
                    <span className="min-w-0 flex-1">
                      <Link href={`/clients/${i.clients.id}`} className="font-medium hover:underline">{i.clients.name}</Link>
                      {i.clients.is_reserved && <ReservedBadge className="ml-2" />}
                      <span className="block truncate text-muted-foreground">{i.title}{i.assignee ? ` · ${i.assignee}${statuses.get(i.assignee) ? ` (${statuses.get(i.assignee)})` : ""}` : ""}{i.duration_hours ? ` · ${num(i.duration_hours)} h` : ""}</span>
                    </span>
                    <span className="w-28 text-right">{i.billable && i.unit_price_ht != null ? formatEUR(num(i.unit_price_ht) * num(i.quantity)) : <span className="text-xs text-muted-foreground">forfait</span>}</span>
                    <span className="w-24">
                      {i.invoice_id ? <Badge tone="green">facturée</Badge> : i.status === "realise" ? <Badge tone="green">réalisée</Badge> : i.status === "annule" ? <Badge>annulée</Badge> : <Badge tone={day <= today ? "orange" : "blue"}>{day <= today ? "à confirmer" : "planifiée"}</Badge>}
                    </span>
                    {!i.invoice_id && (
                      <span className="flex gap-1">
                        {i.status !== "realise" && <form action={setInterventionStatusAction.bind(null, i.id, "realise", month)}><Button size="icon" variant="ghost" title="Marquer réalisée" aria-label="Marquer réalisée"><Check className="h-4 w-4 text-emerald-700" /></Button></form>}
                        {i.status !== "annule" && <form action={setInterventionStatusAction.bind(null, i.id, "annule", month)}><Button size="icon" variant="ghost" title="Annuler" aria-label="Annuler"><X className="h-4 w-4" /></Button></form>}
                        {i.status !== "planifie" && <form action={setInterventionStatusAction.bind(null, i.id, "planifie", month)}><Button size="icon" variant="ghost" title="Remettre au planning" aria-label="Remettre au planning"><RotateCcw className="h-4 w-4" /></Button></form>}
                        <form action={deleteInterventionAction.bind(null, i.id, month)}><Button size="icon" variant="ghost" title="Supprimer" aria-label="Supprimer"><Trash2 className="h-4 w-4 text-destructive" /></Button></form>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
  );
  // Mois en cours : ce qui vient d'abord, le passé se déplie. Autre mois ou filtre : tout est affiché.
  const split = !filtre && today >= start && today <= end;
  const pastDays = split ? [...byDay].filter(([d]) => d < today) : [];
  const nextDays = split ? [...byDay].filter(([d]) => d >= today) : [...byDay];
  return (
    <>
      <PageHeader title="Planning" subtitle="Les passages réalisés alimentent la facture mensuelle automatique de chaque client."
        actions={<>
          <form action={generateFromContractsAction.bind(null, month)}><Button variant="outline"><CalendarPlus className="h-4 w-4" /> Générer depuis les contrats</Button></form>
          {toConfirm > 0 && <form action={markPastDoneAction.bind(null, month)}><Button><Check className="h-4 w-4" /> Marquer les {toConfirm} passés comme réalisés</Button></form>}
        </>} />

      {filtre && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-md border bg-card px-4 py-2 text-sm">
          <b>Filtre actif :</b>
          {{ a_confirmer: "passages passés à confirmer", sans_intervenant: "passages des 7 prochains jours sans intervenant", non_facturees: "prestations réalisées d'un mois passé jamais facturées" }[filtre]}
          <Link href="/planning" className="ml-auto text-primary hover:underline">Retirer le filtre</Link>
        </div>
      )}
      <div className="mb-3 flex flex-wrap items-center gap-2" aria-label="Filtrer par agent">
        <span className="text-[13px] font-medium text-muted-foreground">Agent :</span>
        {[{ id: "", label: "Tous" }, ...((staffList ?? []) as any[]).map((x) => ({ id: x.id as string, label: String(x.full_name).split(" ")[0] })), { id: "aucun", label: "Sans intervenant" }].map((a) => {
          const on = (searchParams.agent ?? "") === a.id;
          return <Link key={a.id || "tous"} href={nav(month, a.id || undefined)} aria-current={on ? "true" : undefined}
            className={`rounded-full border px-3 py-1 text-sm font-medium ${on ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted"}`}>{a.label}</Link>;
        })}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 rounded-full border bg-white p-1">
          <Link href={nav(shift(month, -1))} className="flex h-9 w-9 items-center justify-center rounded-full transition-colors hover:bg-secondary" aria-label="Mois précédent"><ChevronLeft className="h-4 w-4" /></Link>
          <span className="min-w-36 text-center text-sm font-semibold capitalize">{monthLabel(month)}</span>
          <Link href={nav(shift(month, 1))} className="flex h-9 w-9 items-center justify-center rounded-full transition-colors hover:bg-secondary" aria-label="Mois suivant"><ChevronRight className="h-4 w-4" /></Link>
        </div>
        <form className="ml-auto flex gap-2"><input type="hidden" name="mois" value={month} />{searchParams.agent && <input type="hidden" name="agent" value={searchParams.agent} />}
          <Select name="client" defaultValue={searchParams.client ?? ""} className="h-9 w-56"><option value="">Tous les clients</option>{clients?.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
          <Button variant="outline" size="sm">Filtrer</Button></form>
      </div>

      <div className="mb-4 grid grid-cols-3 gap-3 text-center">
        <Card><CardContent className="p-3"><div className="text-xl font-bold">{active.length}</div><div className="text-xs text-muted-foreground">interventions</div></CardContent></Card>
        <Card><CardContent className="p-3"><div className="text-xl font-bold">{hours ? `${hours.toLocaleString("fr-FR")} h` : "—"}</div><div className="text-xs text-muted-foreground">heures prévues</div></CardContent></Card>
        <Link href={`${nav(month)}${showOwed ? "" : "&voir=passage"}#passage`} className="block"><Card className={`transition-shadow hover:shadow-md ${showOwed ? "ring-2 ring-primary" : ""}`}><CardContent className="p-3"><div className="text-xl font-bold">{formatEUR(billable)}</div><div className="text-xs text-muted-foreground">prestations ponctuelles du mois (HT) · voir qui doit quoi</div></CardContent></Card></Link>
      </div>

      {showOwed && (
        <Card id="passage" className="mb-4">
          <CardHeader><CardTitle>Prestations ponctuelles de {monthLabel(month)} : qui doit quoi</CardTitle>
            <Link href="/facturation-auto"><Button size="sm">Préparer les factures du mois</Button></Link>
          </CardHeader>
          {!owed.length ? <Empty>Aucune prestation facturable au passage ce mois-ci.</Empty> : (
            <ul className="divide-y text-sm">{owed.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <span className="min-w-0 flex-1"><Link href={`/clients/${c.id}`} className="font-semibold hover:underline">{c.name}</Link>
                  <span className="block text-xs text-muted-foreground">{c.count} prestation(s) · {formatEUR(c.done)} déjà réalisé(s) à facturer{c.invoiced ? ` · ${formatEUR(c.invoiced)} déjà facturé(s)` : ""}{c.total - c.done - c.invoiced > 0 ? ` · ${formatEUR(c.total - c.done - c.invoiced)} encore à venir` : ""}</span></span>
                <b>{formatEUR(c.total)} HT</b>
                <Link href={`/planning?mois=${month}&client=${c.id}`} className="text-xs text-primary hover:underline">Voir ses prestations</Link>
              </li>
            ))}</ul>
          )}
          <p className="px-5 pb-4 pt-2 text-xs text-muted-foreground">En fin de mois : « Préparer les factures du mois » crée une facture brouillon par client avec ces prestations (et les forfaits). Vous les relisez dans Factures, puis vous validez et envoyez. Les prestations couvertes par un forfait mensuel ne sont pas comptées ici.</p>
        </Card>
      )}

      {!filtre && (
        <section className="mb-6" aria-label="Semaine">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="pce-title text-[22px] text-foreground">Semaine du {longDay(monday)} au {longDay(days[6]!)}</p>
            <div className="flex items-center gap-2">
              <Link href={weekHref(addDays(monday, -7))} aria-label="Semaine précédente" className="flex h-11 w-11 items-center justify-center rounded-full border bg-white transition-colors hover:bg-secondary"><ChevronLeft className="h-5 w-5" /></Link>
              <Link href={`/planning${keep ? `?${keep.slice(1)}` : ""}`} className="inline-flex h-11 items-center rounded-full border bg-white px-5 text-[14px] font-semibold transition-colors hover:bg-secondary">Aujourd&apos;hui</Link>
              <Link href={weekHref(addDays(monday, 7))} aria-label="Semaine suivante" className="flex h-11 w-11 items-center justify-center rounded-full border bg-white transition-colors hover:bg-secondary"><ChevronRight className="h-5 w-5" /></Link>
            </div>
          </div>
          <AgendaView days={days} today={today} events={weekEvents} sources={[]} />
        </section>
      )}

      <details className="group mb-4 rounded-2xl border bg-card">
        <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between px-5 text-[15px] font-semibold"><span>+ Ajouter une intervention</span><span className="text-sm font-medium text-primary group-open:hidden">Ouvrir</span><span className="hidden text-sm font-medium text-primary group-open:inline">Fermer</span></summary>
        <div className="border-t p-5">
          <form action={addInterventionAction} className="grid gap-3 sm:grid-cols-6">
            <Field label="Client *" className="sm:col-span-2">
              <Select name="client_id" required defaultValue={searchParams.client ?? ""}><option value="" disabled>Choisir…</option>
                {clients?.map((c: any) => <option key={c.id} value={c.id}>{c.name}{c.is_reserved ? " 🔒" : ""}</option>)}</Select>
            </Field>
            <Field label="Prestation (catalogue)" className="sm:col-span-2">
              <Select name="service_id" defaultValue=""><option value="">— libre —</option>
                {services.map((s) => <option key={s.id} value={s.id}>{s.name} — {formatEUR(s.unit_price_ht)}</option>)}</Select>
            </Field>
            <Field label="Désignation" hint="Vide = nom de la prestation" className="sm:col-span-2"><Input name="title" /></Field>
            <Field label="Date *"><Input name="scheduled_date" type="date" required defaultValue={today >= start && today <= end ? today : start} /></Field>
            <Field label="Heure"><Input name="start_time" type="time" /></Field>
            <Field label="Durée (h)"><Input name="duration_hours" inputMode="decimal" /></Field>
            <Field label="Intervenant"><Input name="assignee" /></Field>
            <Field label="Qté"><Input name="quantity" inputMode="decimal" defaultValue="1" /></Field>
            <Field label="Prix HT" hint="Vide = prix du catalogue"><Input name="unit_price_ht" inputMode="decimal" /></Field>
            <Field label="Adresse du site" className="sm:col-span-3"><Input name="site_address" /></Field>
            <Field label="Notes" className="sm:col-span-3"><Textarea name="notes" className="min-h-[40px]" /></Field>
            <label className="flex items-center gap-2 text-sm sm:col-span-4"><input type="checkbox" name="billable" defaultChecked /> Facturable au passage (décochez si couvert par un forfait mensuel)</label>
            <div className="sm:col-span-2 sm:text-right"><Button>Ajouter au planning</Button></div>
          </form>
        </div>
      </details>

      {!items.length ? (
        <Card><Empty>Aucune intervention ce mois-ci. Ajoutez-en une ci-dessus ou « Générer depuis les contrats ».</Empty></Card>
      ) : (
        <div className="space-y-3">
          {pastDays.length > 0 && (
            <details className="rounded-2xl border bg-card">
              <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between px-5 text-[15px] font-semibold"><span>Jours passés du mois ({pastDays.reduce((a, [, l]) => a + l.length, 0)} passage(s))</span><span className="text-sm font-medium text-primary">Voir</span></summary>
              <div className="space-y-3 border-t p-3">{pastDays.map(dayCard)}</div>
            </details>
          )}
          {nextDays.map(dayCard)}
        </div>
      )}
    </>
  );
}
