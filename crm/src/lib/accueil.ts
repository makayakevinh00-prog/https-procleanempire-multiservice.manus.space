import type { SupabaseClient } from "@supabase/supabase-js";
import { getSettings, num, numOrNull } from "@/lib/data";
import { monthlyRevenueHt, summarize, weeklyHours, weeklyRevenueHt, type SiteRow } from "@/lib/domain/recruitment";
import { recurrentHt } from "@/lib/indicateurs";
import { parisToday } from "@/lib/domain/dates";
import { loadCockpit } from "@/lib/cockpit";
import { hourlyRate } from "@/lib/domain/palier";
import { formatEUR, round2 } from "@/lib/utils";
import type { Contract } from "@/lib/domain/types";

const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

/** Tous les chiffres de l'accueil. Une seule source pour le site et pour l'application PCE Gestion : ils ne peuvent pas se contredire. */
export async function loadAccueil(supabase: SupabaseClient, mois?: string) {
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
    return { label: MONTHS[Number(key.slice(5)) - 1], value: sumWhere((i) => i.issue_date.startsWith(key)), current: key === month, key, href: `/?mois=${key}#detail-mois`, selected: key === mois };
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

  const picked = series.find((d) => d.key === mois);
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

  // Qui a fait le chiffre de chaque mois (application : on fait défiler les mois au doigt).
  const parMois = Object.fromEntries(series.map((d) => {
    const m = new Map<string, { id: string; label: string; value: number }>();
    for (const i of issued.filter((i) => i.issue_date.startsWith(d.key))) { const c = m.get(i.clients.id) ?? { id: i.clients.id as string, label: i.clients.name as string, value: 0 }; c.value = round2(c.value + num(i.total_ht)); m.set(i.clients.id, c); }
    return [d.key, [...m.values()].sort((a, b) => b.value - a.value)];
  }));
  const ttc12 = round2(issued.filter((i) => i.issue_date >= `${series[0].key}-01`).reduce((a, i) => a + num(i.total_ttc), 0));
  return { today, month, prevMonth, monthName, series, total12, firstData, topClients, cl, activeClients, rows, rec, mrr, hourly, cockpit, outstanding, late, lateAmount, billedMonth, billedPrev, billedTrend, picked, pickedRows, dateLabel, greeting, monthlySeries, parMois, ttc12, prenom: "Kevinh" };
}
export type Accueil = Awaited<ReturnType<typeof loadAccueil>>;
