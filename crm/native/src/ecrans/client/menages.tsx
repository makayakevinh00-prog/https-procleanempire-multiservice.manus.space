import { useState } from "react";
import { View } from "react-native";
import { C, Entre, Puces, T } from "../../natif/kit";
import { Complet, Rien, Scene } from "../../natif/scene";
import { adresse, Bloc, jour, LigneMenage, maj } from "./commun";
import type { Espace, Menage } from "./donnees";

/** Tous les ménages, rangés par jour. */
export function Menages({ e }: { e: Espace }) {
  const aVenir = e.menages.filter((m) => m.date >= e.today && m.status !== "validee"), faits = e.menages.filter((m) => m.date < e.today || m.status === "validee").reverse(), decider = e.menages.filter((m) => m.status === "a_reprendre" || (m.status === "ouverte" && m.date >= e.today));
  const [vue, setVue] = useState("avenir"), l = vue === "faits" ? faits : vue === "decider" ? decider : aVenir;
  const jours = l.reduce<[string, Menage[]][]>((g, m) => { const x = g.find((y) => y[0] === m.date); if (x) x[1].push(m); else g.push([m.date, [m]]); return g; }, []), auj = aVenir.filter((m) => m.date === e.today).length;
  return (
    <Scene id="em" lu={e} teinte={e.profil.primary} titre="Ménages" sous={auj ? `${auj} aujourd'hui · ${aVenir.length} à venir` : `${aVenir.length} à venir`} haut={<View style={{ marginTop: 18 }}><Puces sombre choisi={vue} onChoix={setVue} l={[{ k: "avenir", t: "À venir", n: aVenir.length }, { k: "decider", t: "À traiter", n: decider.length }, { k: "faits", t: "Terminés", n: faits.length }]} /></View>}>
      {!jours.length ? <Rien icone="ClipboardList" t={vue === "decider" ? "Rien à traiter" : vue === "faits" ? "Aucun ménage terminé" : "Aucun ménage prévu"} s={vue === "avenir" ? "Ils apparaissent dès qu'une réservation arrive dans un calendrier relié." : undefined} /> : jours.map(([d, x], g) => (
        <Entre key={`${vue}${d}`} n={Math.min(g, 6)} style={{ marginTop: 18, paddingHorizontal: 16 }}><T s={14} w={700} c={C.gris} style={{ marginLeft: 8, marginBottom: 7 }}>{maj(jour(d, e.today))}</T><Bloc>{x.map((m, i) => <LigneMenage key={m.id} e={e} m={m} fin={i === x.length - 1} />)}</Bloc></Entre>))}
      {e.direct.length > 0 && <Complet href={adresse(e, "menages", "&complet=1")} t="Suivre le trajet sur la carte" />}
    </Scene>
  );
}
