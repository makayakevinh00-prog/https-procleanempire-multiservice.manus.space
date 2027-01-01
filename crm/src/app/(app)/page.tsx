import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Empty } from "@/components/crm/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Donut, RankBars } from "@/components/crm/charts";
import { Cockpit, RevenueCurve } from "@/components/crm/cockpit";
import { loadAccueil } from "@/lib/accueil";
import { PalierCard } from "@/components/crm/palier";
import { Sparkline, Stat } from "@/components/crm/home-kit";
import { Logo3D } from "@/components/crm/logo-3d";
import { Objectives } from "@/components/crm/objectifs";
import { formatEUR, formatHours } from "@/lib/utils";

const eur0 = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} €`;

export default async function Dashboard({ searchParams }: { searchParams?: { mois?: string } }) {
  const { today, month, prevMonth, monthName, series, total12, firstData, topClients, cl, activeClients, rows, rec, mrr, hourly, cockpit, outstanding, late, lateAmount, billedMonth, billedPrev, billedTrend, picked, pickedRows, dateLabel, greeting, monthlySeries, prenom } = await loadAccueil(createClient(), searchParams?.mois);

  return (
    <>
      <header className="flex items-center justify-between gap-4">
        <div className="min-w-0">
        <h1 className="pce-title text-[clamp(26px,3vw,36px)] leading-tight text-foreground">{greeting}, <em>{prenom}.</em></h1>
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
