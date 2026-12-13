import { createClient } from "@/lib/supabase/server";
import { num, numOrNull } from "@/lib/data";
import { monthlyRevenueHt } from "@/lib/domain/recruitment";
import type { Contract } from "@/lib/domain/types";
import { saveYearGoalAction } from "@/app/actions/objectifs";
import { pace, shiftMonth } from "@/lib/objectifs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { round2 } from "@/lib/utils";

const eur0 = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} €`;
const MONTH_NAMES = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

function Bar({ pct, color }: { pct: number; color: string }) {
  return <div className="h-1.5 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full" style={{ width: `${Math.min(100, Math.max(0, pct))}%`, background: color }} /></div>;
}

/**
 * Objectifs compacts : UN objectif pour l'année (fixé une fois) et UN objectif pour le mois, calculé tout seul d'après le mois précédent.
 * Aucun formulaire mensuel, aucun plan : une ligne par objectif. Un objectif mensuel saisi à la main (monthly_goals) reste prioritaire s'il existe.
 */
export async function Objectives({ today }: { today: string }) {
  const sb = createClient();
  const p = pace(today);
  const month = p.month, prev = shiftMonth(month, -1), year = Number(month.slice(0, 4));
  const [inv, ct, manual, yearly] = await Promise.all([
    sb.from("invoices").select("status, issue_date, total_ht").neq("status", "annule").neq("status", "brouillon").gte("issue_date", `${year}-01-01`),
    sb.from("contracts").select("*").eq("status", "actif"),
    sb.from("monthly_goals").select("target").eq("month", month).eq("kind", "ca_facture").maybeSingle(),
    sb.from("yearly_goals").select("target").eq("year", year).maybeSingle(),
  ]);
  if (inv.error || ct.error) return null;
  const yearlyReady = !yearly.error; // table absente (migration pas encore appliquée) : on affiche seulement l'objectif du mois
  const rows = (inv.data ?? []) as any[];
  const billed = (m: string) => round2(rows.filter((i) => String(i.issue_date ?? "").startsWith(m)).reduce((a, i) => a + num(i.total_ht), 0));
  const billedMonth = billed(month), billedPrev = billed(prev);
  const billedYear = round2(rows.reduce((a, i) => a + num(i.total_ht), 0));
  const mrr = round2(((ct.data ?? []) as any[]).map((k) => monthlyRevenueHt({ ...k, monthly_amount_ht: numOrNull(k.monthly_amount_ht), per_visit_amount_ht: numOrNull(k.per_visit_amount_ht), visits_per_week: numOrNull(k.visits_per_week) } as Contract)).filter((v): v is number => v != null).reduce((a, b) => a + b, 0));

  const yearTarget = yearly.data ? num((yearly.data as any).target) : null;
  const manualTarget = !manual.error && manual.data ? num((manual.data as any).target) : null;
  // Objectif du mois : à la main s'il existe, sinon dernier mois facturé (ou contrats récurrents) + 5 %.
  const base = Math.max(billedPrev, mrr);
  const autoTarget = base > 0 ? Math.ceil((base * 1.05) / 100) * 100 : null;
  const monthTarget = manualTarget ?? autoTarget;
  const why = manualTarget ? "fixé à la main" : billedPrev >= mrr ? `${eur0(billedPrev)} le mois dernier + 5 %` : `${eur0(mrr)} de contrats + 5 %`;
  const monthName = MONTH_NAMES[Number(month.slice(5)) - 1];
  const pctMonth = monthTarget ? (billedMonth / monthTarget) * 100 : 0;
  const pctYear = yearTarget ? (billedYear / yearTarget) * 100 : 0;
  const yearElapsed = Math.round(((Number(month.slice(5)) - 1 + p.elapsed) / 12) * 100);

  return (
    <section aria-label="Objectifs" className="mt-6 grid gap-5 rounded-2xl border border-border bg-card/60 px-5 py-4 sm:grid-cols-2">
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-[13px] text-muted-foreground">Objectif de {monthName}</span>
          <span className="num text-[13px] text-muted-foreground">{monthTarget ? `${Math.round(pctMonth)} %` : ""}</span>
        </div>
        {monthTarget ? (
          <>
            <div className="num mt-1 text-[22px] font-semibold leading-tight tracking-tight text-foreground">{eur0(billedMonth)} <small className="text-[13px] font-medium text-muted-foreground">sur {eur0(monthTarget)} HT</small></div>
            <div className="mt-2"><Bar pct={pctMonth} color="#2b4c7e" /></div>
            <p className="mt-1.5 text-xs text-muted-foreground">Calculé d&apos;après : {why}. La facturation part en fin de mois.</p>
          </>
        ) : <p className="mt-1 text-sm text-muted-foreground">Pas encore de facturation de référence pour calculer l&apos;objectif.</p>}
      </div>
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-[13px] text-muted-foreground">Objectif {year}</span>
          <span className="num text-[13px] text-muted-foreground">{yearTarget ? `${Math.round(pctYear)} % · année écoulée à ${yearElapsed} %` : ""}</span>
        </div>
        {yearTarget ? (
          <>
            <div className="num mt-1 text-[22px] font-semibold leading-tight tracking-tight text-foreground">{eur0(billedYear)} <small className="text-[13px] font-medium text-muted-foreground">sur {eur0(yearTarget)} HT</small></div>
            <div className="mt-2"><Bar pct={pctYear} color="#2f7a55" /></div>
          </>
        ) : yearlyReady ? (
          <form action={saveYearGoalAction.bind(null, year)} className="mt-2 flex items-center gap-2">
            <Input name="year_target" type="number" min="1" step="100" inputMode="numeric" placeholder={`CA à facturer en ${year} (HT)`} className="h-9" />
            <Button type="submit" size="sm">Fixer</Button>
          </form>
        ) : <p className="mt-1 text-sm text-muted-foreground">À activer : l&apos;objectif de l&apos;année attend la mise à jour de la base.</p>}
        {yearTarget && yearlyReady && (
          <details className="mt-1.5"><summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">Modifier</summary>
            <form action={saveYearGoalAction.bind(null, year)} className="mt-2 flex items-center gap-2">
              <Input name="year_target" type="number" min="0" step="100" inputMode="numeric" defaultValue={yearTarget} className="h-9" />
              <Button type="submit" size="sm">Enregistrer</Button>
            </form>
          </details>
        )}
      </div>
    </section>
  );
}
