import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getSettings, num, numOrNull } from "@/lib/data";
import { monthlyRevenueHt, summarize, weeklyHours, weeklyRevenueHt, type SiteRow } from "@/lib/domain/recruitment";
import { recurrentHt } from "@/lib/indicateurs";
import { parisToday } from "@/lib/domain/dates";
import { Empty } from "@/components/crm/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Donut, RankBars } from "@/components/crm/charts";
import { Cockpit, RevenueCurve } from "@/components/crm/cockpit";
import { loadCockpit } from "@/lib/cockpit";
import { PalierCard } from "@/components/crm/palier";
import { hourlyRate } from "@/lib/domain/palier";
import { Sparkline, Stat } from "@/components/crm/home-kit";
import { Logo3D } from "@/components/crm/logo-3d";
import { Objectives } from "@/components/crm/objectifs";
import { formatEUR, formatHours, round2 } from "@/lib/utils";
import type { Contract } from "@/lib/domain/types";

const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

const eur0 = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} €`;

export default async function Dashboard({ searchParams }: { searchParams?: { mois?: string } }) {
  const supabase = createClient();
  // Tout part en même temps : plus d'attentes l'une après l'autre. Les factures attendent seulement la mise à jour des retards.
  const overdue = Promise.resolve(supabase.rpc("refresh_overdue"));
  const [settings, contracts, invoices, clients] = await Promise.all([
    getSettings(supabase),
    supabase.from("contracts").select("*, clients(id, name, is_reserved)").eq("status", "actif"),
    overdue.then(() => supabase.from("invoices").select("id, status, issue_date, total_ht, total_ttc, paid_amount, clients(id, name, is_reserved)").neq("status", "annule")),
    supabase.from("clients").select("kind, status")
  ]);
  for (const r of [contracts, invoices, clients]) if (r.error) throw new Error(r.error.message);

  const inv = (invoices.data ?? []) as any[];
  const open = inv.filter((i) => ["envoye", "en_retard"].includes(i.status));
  const late = open.filter((i) => i.status === "en_retard");
  const outstanding = round2(open.reduce((a, i) => a + num(i.total_ttc) - num(i.paid_amount), 0));
  const today = parisToday();
  const [ty, tm] = today.split("-").map(Number);
  const ym = (y: number, m: number) => { const d = new Date(Date.UTC(y, m - 1, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };
  const month = ym(ty, tm), prevMonth = ym(ty, tm - 1);
  const issued = inv.filter((i) => i.status !== "brouillon" && i.issue_date);
  const sumWhere = (f: (i: any) => boolean) => round2(issued.filter(f).reduce((a, i) => a + num(i.total_ht), 0));
  const billedMonth = sumWhere((i) => i.issue_date.startsWith(month));
  // La facturation part en fin de mois : on compare le dernier mois complet au précédent (comparaison juste).
  const prev2Month = ym(ty, tm - 2);
  const billedPrev = sumWhere((i) => i.issue_date.startsWith(prevMonth));
  const billedPrev2 = sumWhere((i) => i.issue_date.startsWith(prev2Month));
  const billedTrend = billedPrev2 > 0 ? { pct: Math.round(((billedPrev - billedPrev2) / billedPrev2) * 100), hint: `${formatEUR(billedPrev)} contre ${formatEUR(billedPrev2)} HT le mois d'avant` } : null;
  const monthName = (key: string) => ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"][Number(key.slice(5)) - 1];
  const series = Array.from({ length: 12 }, (_, k) => {
    const key = ym(ty, tm - 11 + k);
    return { label: MONTHS[Number(key.slice(5)) - 1], value: sumWhere((i) => i.issue_date.startsWith(key)), current: key === month, key, href: `/?mois=${key}#detail-mois`, selected: key === searchParams?.mois };
  });
  const total12 = round2(series.reduce((a, d) => a + d.value, 0));
  const firstData = series.find((d) => d.value > 0);
  const byClient = new Map<string, { label: string; value: number }>();
  for (const i of issued.filter((i) => i.issue_date >= `${series[0].key}-01`)) {
    const c = byClient.get(i.clients.id) ?? { label: i.clients.name, value: 0 };
    c.value = round2(c.value + num(i.total_ht)); byClient.set(i.clients.id, c);
  }
  const topClients = [...byClient.values()].sort((a, b) => b.value - a.value).slice(0, 5);
  const cl = (clients.data ?? []) as any[];
  const activeClients = cl.filter((c) => c.status === "actif");

  const rows: SiteRow[] = ((contracts.data ?? []) as any[]).map((k) => {
    const c = { ...k, monthly_amount_ht: numOrNull(k.monthly_amount_ht), per_visit_amount_ht: numOrNull(k.per_visit_amount_ht),
      hours_per_visit: numOrNull(k.hours_per_visit), visits_per_week: numOrNull(k.visits_per_week) } as Contract;
    return { contract: c, clientName: k.clients.name, weeklyHours: weeklyHours(c), weeklyRevenue: weeklyRevenueHt(c) };
  });
  const rec = summarize(rows, settings);
  const mrr = recurrentHt((contracts.data ?? []) as any[], today).total;
  const hourly = hourlyRate(rows.map((r) => ({ monthly: monthlyRevenueHt(r.contract), weeklyHours: r.weeklyHours })));
  const cockpit = await loadCockpit(supabase, today, { billedMonth, billedPrev, recurring: mrr });
  const lateAmount = round2(late.reduce((a, i) => a + num(i.total_ttc) - num(i.paid_amount), 0));

  const picked = series.find((d) => d.key === searchParams?.mois);
  const pickedRows = picked ? (() => {
    const m = new Map<string, { label: string; value: number; n: number; href: string }>();
    for (const i of issued.filter((i) => i.issue_date.startsWith(picked.key))) {
      const c = m.get(i.clients.id) ?? { label: i.clients.name, value: 0, n: 0, href: `/clients/${i.clients.id}` };
      c.value = round2(c.value + num(i.total_ht)); c.n += 1; m.set(i.clients.id, c);
    }
    return [...m.values()].sort((a, b) => b.value - a.value);
  })() : [];
  const dateLabel = new Date().toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const hour = Number(new Date().toLocaleString("fr-FR", { timeZone: "Europe/Paris", hour: "numeric", hour12: false }).replace(/\D/g, ""));
  const greeting = hour >= 18 || hour < 5 ? "Bonsoir" : "Bonjour";
  const monthlySeries = series.map((d) => d.value);

  return (
    <>
      <header className="flex items-center justify-between gap-4">
        <div className="min-w-0">
        <h1 className="pce-title text-[clamp(26px,3vw,36px)] leading-tight text-foreground">{greeting}, <em>Kevinh.</em></h1>
        <p className="mt-0.5 text-[13px] text-muted-foreground">{dateLabel.charAt(0).toUpperCase() + dateLabel.slice(1)}</p>
        </div>
        <Logo3D />
      </header>

      <Cockpit goal={cockpit.goal} activities={cockpit.activities} week={cockpit.week} />

      <PalierCard recurrent={mrr} contracts={rows.length} />

      <section aria-label="Indicateurs" className="mt-9 grid grid-cols-2 border-t border-border sm:grid-cols-3 sm:divide-x sm:divide-border xl:grid-cols-5">
        {/* Le CA récurrent est déjà dans le bloc « palier » juste au-dessus : ici, ce que les contrats paient de l'heure. */}
        <Stat label="Payé de l'heure" value={hourly.rate == null ? "—" : eur0(hourly.rate)} unit={hourly.rate == null ? undefined : "HT"} href="/contrats"
          tone={hourly.rate == null ? "warn" : undefined}
          hint={hourly.rate == null ? "heures à renseigner sur les contrats" : `${hourly.contracts} contrat${hourly.contracts > 1 ? "s" : ""} · environ ${Math.round(hourly.monthlyHours)} h par mois`} />
        <Stat label={`Facturé en ${monthName(prevMonth)}`} value={eur0(billedPrev)} unit="HT" href="/factures"
          tone={billedTrend ? (billedTrend.pct >= 0 ? "ok" : "err") : undefined}
          hint={billedTrend ? `${billedTrend.pct >= 0 ? "+" : ""}${billedTrend.pct} % · ${monthName(month)} : ${eur0(billedMonth)}` : `${monthName(month)} : ${eur0(billedMonth)}`}>
          <Sparkline values={monthlySeries} label="Facturation des 12 derniers mois" />
        </Stat>
        <Stat label="À encaisser" value={eur0(outstanding)} unit="TTC" href="/factures?statut=en_retard" tone={late.length ? "err" : undefined}
          hint={late.length ? `dont ${eur0(lateAmount)} en retard (${late.length})` : "aucun retard"} />
        {rec.sitesWithHours === 0 && rows.length > 0 ? (
          <Stat label="Heures par semaine" value="—" href="/contrats?filtre=incomplets" tone="warn" hint={`${rec.sitesMissingHours} site(s) sans heures renseignées`} />
        ) : (
          <Stat label="Heures par semaine" value={formatHours(rec.totalHours)} href="/recrutement" hint={`Recrutement : ${rec.level.toUpperCase()}${rec.sitesMissingHours ? ` · ${rec.sitesMissingHours} site(s) sans heures` : ""}`} />
        )}
        <Stat label="Clients actifs" value={String(activeClients.length)} href="/clients"
          hint={`${cl.filter((c) => c.status === "prospect").length} prospect(s)`} />
      </section>


      <Objectives today={today} />


      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Chiffre d&apos;affaires facturé par mois (HT)</CardTitle>
            <span className="text-xs text-muted-foreground">12 mois : <b className="num font-medium text-foreground">{formatEUR(total12)}</b></span>
          </CardHeader>
          <CardContent className="pt-3">
            <RevenueCurve data={series} />
            <p className="mt-2 text-xs text-muted-foreground">Mois en cours en plus clair (incomplet). {firstData && firstData.key !== series[0].key ? `Historique disponible à partir de ${firstData.label} (factures reprises d'Axonaut).` : ""} Passez la souris sur la courbe pour le montant exact, cliquez sur un mois pour voir les clients. <Link href="/analyses" className="font-medium text-primary hover:underline">Toutes les analyses</Link></p>
            {picked && (
              <div id="detail-mois" className="mt-4 rounded-xl bg-secondary/50 p-4">
                <div className="mb-3 flex items-baseline justify-between gap-3">
                  <span className="text-sm font-semibold text-foreground">{monthName(picked.key).charAt(0).toUpperCase() + monthName(picked.key).slice(1)} : qui a fait le chiffre</span>
                  <Link href="/" scroll={false} className="text-xs font-medium text-primary hover:underline">Fermer</Link>
                </div>
                {pickedRows.length ? (
                  <>
                    <RankBars rows={pickedRows.map((r) => ({ label: `${r.label} · ${r.n} facture${r.n > 1 ? "s" : ""} · ${Math.round((r.value / (picked.value || 1)) * 100)} %`, value: r.value, href: r.href }))} />
                    <p className="mt-3 text-xs text-muted-foreground">Total {formatEUR(picked.value)} HT, {pickedRows.length} client{pickedRows.length > 1 ? "s" : ""}.</p>
                  </>
                ) : <p className="text-sm text-muted-foreground">Aucune facture émise ce mois-là.</p>}
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Clients</CardTitle><Link href="/clients" className="text-xs font-medium text-primary hover:underline">Voir</Link></CardHeader>
          <CardContent className="space-y-5">
            <Donut center={String(activeClients.length)} sub="clients actifs"
              parts={[{ label: "Entreprises", value: activeClients.filter((c) => c.kind === "entreprise").length }, { label: "Particuliers", value: activeClients.filter((c) => c.kind !== "entreprise").length }]} />
            <div className="flex gap-4 border-t border-border/70 pt-3 text-xs text-muted-foreground">
              <span>Prospects : <b className="num font-medium text-foreground">{cl.filter((c) => c.status === "prospect").length}</b></span>
              <span>Inactifs : <b className="num font-medium text-foreground">{cl.filter((c) => c.status === "inactif").length}</b></span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader><CardTitle>Meilleurs clients (12 mois, HT)</CardTitle></CardHeader>
        <CardContent>{topClients.length ? <RankBars rows={topClients} /> : <Empty>Aucune facture émise.</Empty>}</CardContent>
      </Card>

    </>
  );
}
