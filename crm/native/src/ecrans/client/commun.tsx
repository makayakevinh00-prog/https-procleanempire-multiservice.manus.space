import { View } from "react-native";
import { Appui, C, Icone, ombre, Pastille, T } from "../../natif/kit";
import { va } from "../../pont/ecran";
import type { Espace, Menage } from "./donnees";

export const adresse = (e: Espace, v: string, x = "") => `/partenaire/${e.token}?v=${v}${x}`;
const midi = (d: string) => new Date(`${d}T12:00:00Z`);
export const plus = (d: string, n: number) => new Date(midi(d).getTime() + n * 864e5).toISOString().slice(0, 10);
export const jour = (d: string, auj: string) => (d === auj ? "Aujourd'hui" : d === plus(auj, 1) ? "Demain" : midi(d).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }));
export const court = (d: string) => midi(d).toLocaleDateString("fr-FR", { weekday: "short", timeZone: "UTC" }).replace(".", "");
export const heure = (h: string) => `${Number(h.slice(0, 2))} h${h.slice(3, 5) === "00" ? "" : ` ${h.slice(3, 5)}`}`;
export const maj = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** État d'un ménage : les mêmes mots que le site. */
export function etat(m: Menage): { t: string; c: string; fond: string } {
  if (m.status === "validee") return { t: "Fait et contrôlé", c: "#0b7a3c", fond: "#e7f7ee" };
  if (m.status === "a_reprendre") return { t: "À reprendre", c: C.rouge, fond: "#fdecea" };
  if (m.status === "ouverte") return { t: "Recherche d'un nettoyeur", c: "#9a5300", fond: "#fff1dc" };
  if (m.status === "a_verifier") return { t: "En contrôle", c: "#5a2fd0", fond: "#f0ebff" };
  return m.arrived ? { t: "En cours", c: C.roi, fond: C.doux } : { t: "Accepté", c: C.roi, fond: C.doux };
}
/** Une ligne de ménage. Avec un nettoyeur, elle ouvre le suivi, les messages et l'avis. */
export function LigneMenage({ e, m, fin }: { e: Espace; m: Menage; fin: boolean }) {
  const s = etat(m), ouvre = m.cleaner ? () => va(`/partenaire/${e.token}/menage/${m.id}`) : undefined;
  return (
    <View style={{ borderBottomWidth: fin ? 0 : 1, borderBottomColor: "#eef1f6" }}><Appui role="link" force={0.98} nom={`${m.title}, ${jour(m.date, e.today)}, ${s.t}`} onPress={ouvre} style={{ flexDirection: "row", alignItems: "center", gap: 13, padding: 14, minHeight: 78 }}>
      <Pastille nom={m.title} />
      <View style={{ flex: 1, gap: 4 }}>
        <T s={16} w={600} numberOfLines={1}>{m.title}</T>
        <T s={13} c={C.gris} numberOfLines={1}>{heure(m.window_start)} à {heure(m.window_end)}{m.cleaner ? ` · ${m.cleaner}` : ""}{m.arrived && m.tasks > 0 && m.status === "acceptee" ? ` · ${m.tasks_done}/${m.tasks} tâches` : ""}</T>
        <View style={{ alignSelf: "flex-start", borderRadius: 10, paddingHorizontal: 9, paddingVertical: 4, backgroundColor: s.fond }}><T s={12} w={600} c={s.c}>{s.t}</T></View>
      </View>
      {ouvre ? <Icone nom="ChevronRight" t={18} c="#98a2b3" /> : null}
    </Appui></View>
  );
}
export const Bloc = ({ children }: { children: React.ReactNode }) => <View style={[{ backgroundColor: "#fff", borderRadius: 24, borderCurve: "continuous" }, ombre]}>{children}</View>;
export const Titre = ({ t, lien, onLien }: { t: string; lien?: string; onLien?: () => void }) => <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 8, minHeight: 44 }}><T s={19} w={700} accessibilityRole="header">{t}</T>{lien ? <Appui role="link" nom={lien} onPress={onLien} style={{ minHeight: 44, justifyContent: "center", paddingLeft: 12 }}><T s={15} w={600} c={C.roi}>{lien}</T></Appui> : null}</View>;
