/** Paliers de ménages faits : une étoile par palier. Elles saluent la régularité et ne changent rien à la paie. */
export const WEEK_STARS = [3, 6, 10], MONTH_STARS = [10, 20, 30];

/** Étoiles gagnées, avancement vers la suivante (0 à 100) et phrase affichée. */
export function stars(count: number, tiers: number[]) {
  const won = tiers.filter((t) => count >= t).length, next = tiers[won] ?? null, prev = tiers[won - 1] ?? 0;
  const done = `${count} ménage${count > 1 ? "s" : ""}`;
  return { won, pct: next == null ? 100 : Math.round(((count - prev) / (next - prev)) * 100), text: next == null ? `${done} : toutes les étoiles sont à vous, bravo !` : `${done} · encore ${next - count} pour la ${won === 0 ? "première" : won === 1 ? "deuxième" : "troisième"} étoile` };
}
