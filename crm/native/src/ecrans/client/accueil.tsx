import { useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { Anneaux } from "../../natif/anneaux";
import { Appui, C, Carte, Compte, Entre, eur, Icone, T } from "../../natif/kit";
import { Rien, Scene } from "../../natif/scene";
import { Tours } from "../../natif/tours";
import { va } from "../../pont/ecran";
import { adresse, Bloc, court, jour, LigneMenage, maj, plus, Titre } from "./commun";
import type { Espace } from "./donnees";
import { Inviter } from "./equipe";
import { FormeLogement } from "./logements";

/** L'accueil : la semaine en relief, ce qui se passe maintenant, ce qui demande une décision, et le mois. */
export function Accueil({ e }: { e: Espace }) {
  const { width } = useWindowDimensions(), [j, setJ] = useState(0), [feuille, setFeuille] = useState<"logement" | "equipe" | null>(null);
  const jours = Array.from({ length: 7 }, (_, i) => { const d = plus(e.today, i), l = e.menages.filter((m) => m.date === d); return { d, l }; }), choisi = jours[j]!, semaine = jours.reduce((n, x) => n + x.l.length, 0);
  const membres = e.equipe?.members.length ?? 0, etapes = [
    { ok: e.logements.length > 0, t: "Ajouter un logement", s: "Son adresse et l'accès.", f: () => setFeuille("logement") },
    { ok: e.logements.some((l) => l.has_ical), t: "Relier un calendrier", s: "Airbnb, Booking ou Abritel : les ménages se créent seuls.", f: () => va(adresse(e, "logements")) },
    { ok: membres > 0 || e.menages.some((m) => m.cleaner), t: "Inviter votre équipe de ménage", s: "Votre entreprise ou un indépendant.", f: () => setFeuille("equipe") }
  ], faites = etapes.filter((x) => x.ok).length, a = e.plan?.alerts;
  const traiter: { t: string; s: string; rouge?: boolean; f: () => void }[] = [
    ...(a?.redo ?? []).map((x) => ({ t: x.listing, s: `Ménage à reprendre, ${jour(x.date, e.today).toLowerCase()}`, rouge: true, f: () => va(`/partenaire/${e.token}/menage/${x.id}`) })),
    ...(a?.unassigned ?? []).map((x) => ({ t: x.listing, s: `Personne pour le ménage, ${jour(x.date, e.today).toLowerCase()}`, f: () => va(adresse(e, "menages")) })),
    ...(a?.tight ?? []).map((x) => ({ t: x.listing, s: `Départ et arrivée le même jour, ${jour(x.date, e.today).toLowerCase()}`, f: () => va(adresse(e, "calendriers")) })),
    ...e.logements.filter((l) => l.last_sync_error).map((l) => ({ t: l.name, s: "Le calendrier ne répond plus : vérifiez le lien", rouge: true, f: () => va(adresse(e, "logements")) })),
    ...e.logements.filter((l) => l.linen_per_stay > 0 && l.linen_clean < l.linen_per_stay).map((l) => ({ t: l.name, s: `Linge propre : ${l.linen_clean} sur ${l.linen_per_stay}`, f: () => va(adresse(e, "logements")) })),
    ...e.logements.filter((l) => l.price == null).map((l) => ({ t: l.name, s: "Tarif du ménage en attente chez ProClean", f: () => va(adresse(e, "logements")) }))
  ];
  const k = e.plan?.kpi;
  return (
    <>
      <Scene id="ec" lu={e} teinte={e.profil.primary} titre={e.profil.display_name || e.profil.name} sous={semaine ? `${semaine} ménage${semaine > 1 ? "s" : ""} dans les 7 jours` : "Aucun ménage dans les 7 jours"} haut={
        <View style={{ paddingHorizontal: 14, marginTop: 12 }}><Tours largeur={width - 28} h={112} neutre choisi={j} onChoix={setJ} l={jours.map((x) => ({ nom: String(Number(x.d.slice(8))), haut: court(x.d), v: x.l.length, rouge: x.l.some((m) => m.status === "a_reprendre" || m.status === "ouverte"), lu: `${jour(x.d, e.today)}, ${x.l.length} ménage${x.l.length > 1 ? "s" : ""}` }))} /></View>}>
        <View style={{ paddingHorizontal: 16, gap: 14, marginTop: 10 }}>
          {faites < 3 && <Entre><Carte style={{ gap: 4 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 16, marginBottom: 6 }}><Anneaux t={64} ep={9} l={[{ part: faites / 3, de: C.ciel, a: C.roi }]} /><View style={{ flex: 1 }}><T s={19} w={700}>{faites ? "Presque prêt" : "Bienvenue"}</T><T s={14} c={C.gris} style={{ marginTop: 2, lineHeight: 19 }}>{3 - faites} étape{faites < 2 ? "s" : ""} et vos ménages tournent seuls.</T></View></View>
            {etapes.map((x) => <Appui key={x.t} nom={`${x.t}${x.ok ? ", fait" : ""}`} force={0.98} onPress={x.ok ? undefined : x.f} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 58 }}><Icone nom={x.ok ? "CheckCircle2" : "Plus"} c={x.ok ? C.vert : C.roi} t={24} /><View style={{ flex: 1 }}><T s={16} w={600} c={x.ok ? C.gris : C.encre}>{x.t}</T>{x.ok ? null : <T s={13} c={C.gris} style={{ lineHeight: 18 }}>{x.s}</T>}</View>{x.ok ? null : <Icone nom="ChevronRight" t={18} c="#98a2b3" />}</Appui>)}
          </Carte></Entre>}

          {e.direct.length > 0 && <Entre n={1}><Titre t="En direct" lien="Voir la carte" onLien={() => va(adresse(e, "menages", "&complet=1"))} /><Bloc>{e.direct.map((d, i) => <View key={d.job} style={{ flexDirection: "row", alignItems: "center", gap: 13, padding: 15, borderBottomWidth: i === e.direct.length - 1 ? 0 : 1, borderBottomColor: "#eef1f6" }}><View style={{ width: 44, height: 44, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: d.arrived_at ? "#e7f7ee" : C.doux }}><Icone nom={d.arrived_at ? "Sparkles" : "Navigation"} c={d.arrived_at ? C.vert : C.roi} /></View><View style={{ flex: 1 }}><T s={16} w={600} numberOfLines={1}>{d.title}</T><T s={14} c={C.gris} style={{ marginTop: 2 }}>{d.cleaner ?? "Le nettoyeur"} {d.status === "a_verifier" ? "a terminé, contrôle en cours" : d.arrived_at ? "est sur place" : d.eta_minutes != null ? `arrive dans ${d.eta_minutes} min` : d.moving ? "est en route" : "a accepté"}</T></View></View>)}</Bloc></Entre>}

          <Entre n={2}><Titre t={maj(jour(choisi.d, e.today))} lien="Tout voir" onLien={() => va(adresse(e, "menages"))} /><Bloc>{choisi.l.length ? choisi.l.map((m, i) => <LigneMenage key={m.id} e={e} m={m} fin={i === choisi.l.length - 1} />) : <Rien icone="CalendarDays" t="Rien de prévu ce jour" s={e.logements.length ? "Touchez un autre jour au-dessus." : undefined} />}</Bloc></Entre>

          {traiter.length > 0 && <Entre n={3}><Titre t="À traiter" /><Bloc>{traiter.slice(0, 6).map((x, i, t) => <View key={i} style={{ borderBottomWidth: i === t.length - 1 ? 0 : 1, borderBottomColor: "#eef1f6" }}><Appui role="link" nom={`${x.t}. ${x.s}`} force={0.98} onPress={x.f} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 15, minHeight: 66 }}><View style={{ width: 10, height: 10, borderRadius: 10, backgroundColor: x.rouge ? C.rouge : C.ambre }} /><View style={{ flex: 1 }}><T s={16} w={600} numberOfLines={1}>{x.t}</T><T s={14} c={C.gris} style={{ marginTop: 1, lineHeight: 19 }}>{x.s}</T></View><Icone nom="ChevronRight" t={18} c="#98a2b3" /></Appui></View>)}</Bloc></Entre>}

          <Entre n={4}><View style={{ flexDirection: "row", gap: 12 }}>{([["Logement", "Building2", () => setFeuille("logement")], ["Équipe", "UserPlus", () => setFeuille("equipe")], ["Dates", "CalendarPlus", () => va(adresse(e, "calendriers"))], ["Factures", "Receipt", () => va(adresse(e, "factures"))]] as [string, string, () => void][]).map(([n, i, f]) => <View key={n} style={{ flex: 1 }}><Appui nom={{ Logement: "Ajouter un logement", "Équipe": "Inviter un membre", Dates: "Bloquer des dates", Factures: "Factures" }[n]} onPress={f} style={{ backgroundColor: "#fff", borderRadius: 22, borderCurve: "continuous", alignItems: "center", gap: 8, paddingVertical: 15 }}><Icone nom={i} c={C.roi} t={24} /><T s={13} w={600} maxFontSizeMultiplier={1.1}>{n}</T></Appui></View>)}</View></Entre>

          {k && k.done_month > 0 ? <Entre n={5}><Carte style={{ gap: 14 }}><T s={19} w={700}>Ce mois-ci</T><View style={{ flexDirection: "row" }}><View style={{ flex: 1 }}><Compte v={k.done_month} f={(n) => String(Math.round(n))} s={32} w={700} /><T s={14} c={C.gris}>ménages faits</T></View><View style={{ flex: 1.3 }}><Compte v={Number(k.cost_month)} f={eur} s={32} w={700} /><T s={14} c={C.gris}>de ménages, HT</T></View>{k.occupancy_pct != null && <View style={{ flex: 1 }}><Compte v={Number(k.occupancy_pct)} f={(n) => `${Math.round(n)} %`} s={32} w={700} /><T s={14} c={C.gris}>occupés</T></View>}</View></Carte></Entre> : null}
        </View>
      </Scene>
      {feuille === "logement" && <FormeLogement e={e} ferme={() => setFeuille(null)} />}
      {feuille === "equipe" && <Inviter e={e} ferme={() => setFeuille(null)} />}
    </>
  );
}
