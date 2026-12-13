"use client";

import { useState } from "react";
import { Plus, Trash2, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/form";
import { documentTotals, lineTotals } from "@/lib/domain/billing";
import { formatEUR } from "@/lib/utils";
import type { Line } from "@/lib/domain/types";

export interface ServiceOption {
  id: string; code: string | null; name: string; description: string | null; unit: string | null; unit_price_ht: number; vat_rate: number;
  duration_hours?: number | null; materials_cost_ht?: number; target_margin_pct?: number | null;
}

/** Paramètres de marge : coût horaire (indépendant ou nettoyeur) et marge cible par défaut. */
export interface MarginSettings { hourly: number; targetPct: number }

interface Row { title: string; detail: string; showDetail: boolean; catalogDetail: string; quantity: string; unit_price_ht: string; vat_rate: string; hours?: number | null; materials?: number; target?: number | null }

const num = (s: string) => { const n = Number(String(s).replace(",", ".")); return Number.isFinite(n) ? n : 0; };
const splitDescription = (d: string): [string, string] => {
  const i = d.indexOf("\n");
  return i < 0 ? [d.trim(), ""] : [d.slice(0, i).trim(), d.slice(i + 1).trim()];
};
const GROUPS: Record<string, string> = {
  AIR: "Ménage Airbnb", BUR: "Bureaux et commerces", CTR: "Contrats clients", DEC: "Décontamination", DET: "Véhicules",
  ENT: "Entretien récurrent", LIN: "Linge", PIG: "Anti-pigeons", REM: "Remise en état"
};

export function LinesEditor({ initial, defaultVat, services = [], margin }: { initial?: Line[]; defaultVat: number; services?: ServiceOption[]; margin?: MarginSettings }) {
  const [hourlyInput, setHourlyInput] = useState(margin ? String(margin.hourly) : "0");
  const [withCleaner, setWithCleaner] = useState(false);
  const blank = (): Row => ({ title: "", detail: "", showDetail: false, catalogDetail: "", quantity: "1", unit_price_ht: "", vat_rate: String(defaultVat) });
  const [rows, setRows] = useState<Row[]>(() =>
    initial?.length
      ? initial.map((l) => {
          const [title, detail] = splitDescription(l.description);
          return { title, detail, showDetail: !!detail, catalogDetail: "", quantity: String(l.quantity), unit_price_ht: String(l.unit_price_ht), vat_rate: String(l.vat_rate), hours: undefined };
        })
      : [blank()]
  );
  const set = (i: number, patch: Partial<Row>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  const lines: Line[] = rows.map((r) => ({
    description: r.detail.trim() ? `${r.title.trim()}\n${r.detail.trim()}` : r.title.trim(),
    quantity: num(r.quantity), unit_price_ht: num(r.unit_price_ht), vat_rate: num(r.vat_rate)
  }));
  const totals = documentTotals(lines);
  const hourly = num(hourlyInput);
  const rowMargin = (r: Row, i: number) => {
    if (!margin || r.hours == null) return null;
    const qty = num(r.quantity) || 1;
    const cost = (r.hours * hourly + (r.materials ?? 0)) * qty;
    const ht = lineTotals(lines[i]).ht;
    if (ht <= 0) return null;
    const m = ht - cost; const pct = (m / ht) * 100; const target = r.target ?? margin.targetPct;
    return { cost, m, pct, target, ok: pct >= target, loss: m < 0 };
  };
  const margins = rows.map(rowMargin);
  const known = margins.filter((x): x is NonNullable<typeof x> => !!x);
  const totCost = known.reduce((a, x) => a + x.cost, 0);
  const totHt = rows.reduce((a, r, i) => a + (margins[i] ? lineTotals(lines[i]).ht : 0), 0);
  const totPct = totHt > 0 ? ((totHt - totCost) / totHt) * 100 : null;
  const worst = known.some((x) => x.loss) ? "loss" : known.some((x) => !x.ok) ? "low" : "ok";

  const addService = (id: string) => {
    const s = services.find((x) => x.id === id);
    if (!s) return;
    const row: Row = { title: s.name, detail: "", showDetail: false, catalogDetail: s.description ?? "", quantity: "1", unit_price_ht: String(s.unit_price_ht), vat_rate: String(s.vat_rate), hours: s.duration_hours ?? null, materials: s.materials_cost_ht ?? 0, target: s.target_margin_pct ?? null };
    setRows((r) => (r.length === 1 && !r[0].title && !r[0].unit_price_ht ? [row] : [...r, row]));
  };

  const grouped = new Map<string, ServiceOption[]>();
  for (const s of services) {
    const g = GROUPS[(s.code ?? "").split("-")[0]] ?? "Autres";
    grouped.set(g, [...(grouped.get(g) ?? []), s]);
  }

  return (
    <div className="space-y-3">
      <input type="hidden" name="lines" value={JSON.stringify(lines)} />

      <div className="flex flex-wrap items-center gap-2">
        {services.length > 0 && (
          <select aria-label="Ajouter une prestation du catalogue" value="" onChange={(e) => addService(e.target.value)}
            className="h-10 min-w-0 flex-1 rounded-md border bg-card px-3 text-sm sm:max-w-md">
            <option value="">➕ Ajouter une prestation du catalogue…</option>
            {[...grouped.entries()].map(([g, list]) => (
              <optgroup key={g} label={g}>
                {list.map((s) => <option key={s.id} value={s.id}>{s.name} — {formatEUR(s.unit_price_ht)}{s.unit ? ` / ${s.unit}` : ""}</option>)}
              </optgroup>
            ))}
          </select>
        )}
        <Button type="button" variant="outline" onClick={() => setRows((r) => [...r, blank()])}><Plus className="h-4 w-4" /> Ligne libre</Button>
      </div>
      {margin && (
        <div className="flex flex-wrap items-center gap-3 rounded-md bg-muted px-3 py-2 text-xs">
          <span className="font-semibold">Qui réalise la prestation ?</span>
          <label className="flex items-center gap-1"><input type="radio" checked={!withCleaner} onChange={() => { setWithCleaner(false); setHourlyInput(String(margin.hourly)); }} /> Moi / mon équipe ({formatEUR(margin.hourly)}/h)</label>
          <label className="flex items-center gap-1"><input type="radio" checked={withCleaner} onChange={() => setWithCleaner(true)} /> Un nettoyeur à</label>
          {withCleaner && <Input className="h-8 w-20" inputMode="decimal" value={hourlyInput} onChange={(e) => setHourlyInput(e.target.value)} aria-label="Coût horaire du nettoyeur" />}
          {withCleaner && <span>€/h</span>}
        </div>
      )}

      <div className="hidden grid-cols-[1fr_5rem_7rem_5rem_6.5rem_2.5rem] gap-2 px-1 text-xs font-semibold uppercase text-muted-foreground sm:grid">
        <span>Désignation</span><span>Qté</span><span>PU HT (€)</span><span>TVA %</span><span className="text-right">Total HT</span><span />
      </div>

      {rows.map((r, i) => (
        <div key={i} className="rounded-md border bg-card p-2 sm:p-3">
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-[1fr_5rem_7rem_5rem_6.5rem_2.5rem] sm:items-center">
            <Input className="col-span-3 sm:col-span-1" placeholder="Désignation (court)" value={r.title} onChange={(e) => set(i, { title: e.target.value })} aria-label="Désignation" />
            <Input inputMode="decimal" value={r.quantity} onChange={(e) => set(i, { quantity: e.target.value })} aria-label="Quantité" />
            <Input inputMode="decimal" placeholder="Prix" value={r.unit_price_ht} onChange={(e) => set(i, { unit_price_ht: e.target.value })} aria-label="Prix unitaire HT" />
            <Input inputMode="decimal" value={r.vat_rate} onChange={(e) => set(i, { vat_rate: e.target.value })} aria-label="TVA" />
            <div className="col-span-2 text-right text-sm font-semibold sm:col-span-1">{formatEUR(lineTotals(lines[i]).ht)}</div>
            <Button type="button" variant="ghost" size="icon" onClick={() => setRows((x) => x.filter((_, j) => j !== i))} disabled={rows.length === 1} aria-label="Supprimer la ligne">
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
          {margins[i] && (
            <p className={`mt-1.5 text-xs font-medium ${margins[i]!.loss ? "text-red-700" : margins[i]!.ok ? "text-green-700" : "text-amber-700"}`}>
              Marge {formatEUR(margins[i]!.m)} ({margins[i]!.pct.toFixed(1).replace(".", ",")} %) · coût {formatEUR(margins[i]!.cost)}
              {margins[i]!.loss ? " · ⚠ vous perdez de l'argent sur cette ligne" : margins[i]!.ok ? "" : ` · ⚠ sous votre cible de ${margins[i]!.target} %`}
            </p>
          )}
          {r.showDetail ? (
            <Textarea className="mt-2 min-h-[64px] text-xs" placeholder="Détail affiché sous la désignation (facultatif)" value={r.detail} onChange={(e) => set(i, { detail: e.target.value })} aria-label="Détail" />
          ) : (
            <div className="mt-1.5 flex gap-3 text-xs">
              <button type="button" className="text-primary hover:underline" onClick={() => set(i, { showDetail: true })}>＋ Ajouter un détail</button>
              {r.catalogDetail && (
                <button type="button" className="inline-flex items-center gap-1 text-muted-foreground hover:underline" onClick={() => set(i, { showDetail: true, detail: r.catalogDetail })}>
                  <FileText className="h-3 w-3" /> Insérer la description du catalogue
                </button>
              )}
            </div>
          )}
        </div>
      ))}

      {totPct != null && (
        <div className={`rounded-md border p-3 text-sm ${worst === "loss" ? "border-red-300 bg-red-50 text-red-900" : worst === "low" ? "border-amber-300 bg-amber-50 text-amber-900" : "border-green-300 bg-green-50 text-green-900"}`}>
          <b>Marge du devis : {formatEUR(totHt - totCost)} ({totPct.toFixed(1).replace(".", ",")} %)</b>
          {worst === "loss" && " — ce devis fait perdre de l'argent : augmentez le prix ou réduisez le temps."}
          {worst === "low" && " — au moins une ligne est sous votre marge cible : vérifiez avant d'envoyer."}
          {worst === "ok" && " — au-dessus de votre cible."}
          <span className="block text-xs opacity-80">Visible par vous seulement, jamais sur le PDF client.</span>
        </div>
      )}
      <dl className="ml-auto w-full max-w-xs space-y-1 text-sm">
        <div className="flex justify-between"><dt className="text-muted-foreground">Total HT</dt><dd>{formatEUR(totals.ht)}</dd></div>
        <div className="flex justify-between"><dt className="text-muted-foreground">TVA</dt><dd>{formatEUR(totals.vat)}</dd></div>
        <div className="flex justify-between border-t pt-1 text-base font-bold"><dt>Total TTC</dt><dd>{formatEUR(totals.ttc)}</dd></div>
      </dl>
    </div>
  );
}
