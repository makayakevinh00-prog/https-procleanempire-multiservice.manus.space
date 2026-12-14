export const euro = (n: number | null | undefined) => `${(Number(n) || 0).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
export const hhmm = (t: string | null | undefined) => (t ? t.slice(0, 5).replace(":", " h ").replace(/ h 00$/, " h") : "");
export const dayLabel = (iso: string) => {
  const d = new Date(`${iso}T12:00:00`);
  const today = new Date(); today.setHours(12, 0, 0, 0);
  const diff = Math.round((d.getTime() - today.getTime()) / 86400000);
  if (diff === 0) return "Aujourd'hui";
  if (diff === 1) return "Demain";
  return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }).replace(/^./, (c) => c.toUpperCase());
};
export const isToday = (iso: string) => dayLabel(iso) === "Aujourd'hui";
