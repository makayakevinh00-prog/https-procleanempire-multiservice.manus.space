/** Libellés du bloc « Aujourd'hui » : fonctions pures, testées. */
export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function dayLabel(date: string, today: string): string {
  if (date === today) return "Aujourd'hui";
  if (date === addDays(today, 1)) return "Demain";
  const s = new Date(`${date}T00:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export const hourLabel = (t: string | null | undefined): string => (t ? t.slice(0, 5).replace(":", " h ").replace(" h 00", " h") : "heure à fixer");

export const lateDays = (due: string | null | undefined, today: string): number =>
  due && due < today ? Math.round((Date.parse(today) - Date.parse(due)) / 86_400_000) : 0;

/** Lien d'appel : chiffres et « + » seulement ; rien si le numéro est trop court pour être composé. */
export function telHref(phone: string | null | undefined): string | null {
  const n = (phone ?? "").replace(/[^\d+]/g, "");
  return n.length >= 8 ? `tel:${n}` : null;
}
