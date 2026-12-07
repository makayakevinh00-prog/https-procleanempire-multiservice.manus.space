/**
 * Tri de la liste « Actions à faire » : fonction pure, sans accès à la base (testable seule).
 * Ordre : couleur (urgent, à traiter, information) ; dans une couleur, les retards de paiement d'abord
 * (le plus ancien, puis le plus gros), ensuite les éléments précis (un devis, un brouillon), enfin les compteurs génériques.
 */
export type ActionTone = "red" | "orange" | "blue";
export type ActionKind = "late_payment" | "item" | "count";

export type Sortable = {
  tone: ActionTone;
  count?: number;
  kind?: ActionKind;
  /** Jours de retard (retards de paiement). */
  days?: number;
  /** Montant concerné en euros TTC (reste dû pour un retard de paiement). */
  amount?: number;
};

const TONE = { red: 0, orange: 1, blue: 2 } as const;
const GROUP = { late_payment: 0, item: 1, count: 2 } as const;

/** Un élément sans `kind` est un compteur s'il a un `count`, sinon un élément précis. */
export function kindOf(a: Sortable): ActionKind {
  return a.kind ?? (a.count !== undefined ? "count" : "item");
}

export function compareActions(a: Sortable, b: Sortable): number {
  if (TONE[a.tone] !== TONE[b.tone]) return TONE[a.tone] - TONE[b.tone];
  const ga = GROUP[kindOf(a)], gb = GROUP[kindOf(b)];
  if (ga !== gb) return ga - gb;
  const d = (b.days ?? 0) - (a.days ?? 0);
  if (d) return d;
  return (b.amount ?? 0) - (a.amount ?? 0);
}

/** Tri stable (Array.prototype.sort l'est) : à égalité, l'ordre d'écriture dans loadActions est conservé. */
export function sortActions<T extends Sortable>(items: T[]): T[] {
  return [...items].sort(compareActions);
}
