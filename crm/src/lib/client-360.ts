/** Chronologie unique d'un client : échanges, passages, anomalies, documents. */
export type Evenement = { id: string; date: string; type: string; texte: string; href: string | null };

export function chronologie(d: {
  interactions?: any[] | null; passages?: any[] | null; anomalies?: any[] | null;
  factures?: any[] | null; devis?: any[] | null; signatures?: any[] | null;
}): Evenement[] {
  const out: Evenement[] = [];
  const add = (id: string, date: string | null | undefined, type: string, texte: string, href: string | null) => {
    if (date) out.push({ id, date, type, texte, href });
  };
  for (const i of d.interactions ?? []) add(i.id, i.occurred_at, i.kind, i.summary, null);
  for (const p of d.passages ?? []) add(p.id, p.scheduled_date, "passage", `${p.title} (${String(p.stage ?? "").replace(/_/g, " ")})`, `/missions/${p.id}`);
  for (const a of d.anomalies ?? []) add(a.id, a.created_at, a.kind, `${a.description} (${a.status})`, "/missions/problemes");
  for (const f of d.factures ?? []) add(f.id, f.issue_date, "facture", `Facture ${f.number ?? "brouillon"} (${String(f.status).replace(/_/g, " ")})`, `/factures/${f.id}`);
  for (const q of d.devis ?? []) add(q.id, q.issue_date, "devis", `Devis ${q.number} (${q.status})`, `/devis/${q.id}`);
  for (const s of d.signatures ?? []) add(s.id, s.signed_at, "signature", `${s.kind === "devis" ? "Devis" : "Contrat"} ${s.doc_number} signé en ligne`, null);
  return out.sort((a, b) => b.date.localeCompare(a.date));
}
