import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Champ, FeuilleForme, Segments } from "../../natif/champs";
import { Feuille } from "../../natif/barre";
import { Appui, Bouton, C, Entre, eur, Icone, ombre, Pastille, Rond, T } from "../../natif/kit";
import { Rien, Scene, useAction } from "../../natif/scene";
import { va } from "../../pont/ecran";
import { Formulaire } from "../../pont/formulaire";
import { adresse, jour } from "./commun";
import type { Espace, Logement } from "./donnees";

const PLATEFORMES = [{ k: "airbnb", t: "Airbnb" }, { k: "booking", t: "Booking" }, { k: "abritel", t: "Abritel" }, { k: "autre", t: "Autre" }];
/** Ajouter ou modifier un logement. Le lien du calendrier se colle depuis Airbnb, Booking ou Abritel. */
export function FormeLogement({ e, l, ferme }: { e: Espace; l?: Logement; ferme: () => void }) {
  return (
    <FeuilleForme titre={l ? l.name : "Nouveau logement"} sous={l ? undefined : "Nom et adresse suffisent pour commencer."} bouton={l ? "Enregistrer" : "Ajouter ce logement"} action="partnerSaveListingAction" args={[e.token, l?.id ?? null]} ferme={ferme}
      depart={{ name: l?.name ?? "", address: l?.address ?? "", postal_code: l?.postal_code ?? "", city: l?.city ?? "", access_notes: l?.access_notes ?? "", platform: l?.platform ?? "airbnb", checkout_time: (l?.checkout_time ?? "11:00").slice(0, 5), ical_url: "" }}
      verifie={(v) => (v.name!.trim().length < 2 ? "Donnez un nom au logement." : !v.address!.trim() ? "Indiquez l'adresse." : !/^\d{5}$/.test(v.postal_code!.trim()) ? "Le code postal a 5 chiffres." : !/^([01]?\d|2[0-3]):[0-5]\d$/.test(v.checkout_time!.trim()) ? "L'heure de départ s'écrit 11:00." : null)}>
      {(v, met) => <>
        <Champ nom="Nom du logement" value={v.name} onChangeText={(x) => met("name", x)} placeholder="Studio Gare" />
        <Champ nom="Adresse" value={v.address} onChangeText={(x) => met("address", x)} textContentType="streetAddressLine1" autoComplete="street-address" />
        <View style={{ flexDirection: "row", gap: 12 }}><View style={{ width: 120 }}><Champ nom="Code postal" value={v.postal_code} onChangeText={(x) => met("postal_code", x)} keyboardType="number-pad" maxLength={5} /></View><View style={{ flex: 1 }}><Champ nom="Ville" value={v.city} onChangeText={(x) => met("city", x)} /></View></View>
        <Champ nom="Accès" value={v.access_notes} onChangeText={(x) => met("access_notes", x)} placeholder="Boîte à clés, code, étage" aide="Montré au nettoyeur seulement après qu'il a accepté le ménage." />
        <Segments nom="Plateforme" l={PLATEFORMES} choisi={v.platform!} onChoix={(x) => met("platform", x)} />
        <Champ nom="Heure de départ" value={v.checkout_time} onChangeText={(x) => met("checkout_time", x)} placeholder="11:00" keyboardType="numbers-and-punctuation" />
        <Champ nom="Lien du calendrier" value={v.ical_url} onChangeText={(x) => met("ical_url", x)} placeholder="https://…" autoCapitalize="none" autoCorrect={false} keyboardType="url" aide={l?.has_ical ? "Un calendrier est déjà relié. Laissez vide pour le garder." : "Dans Airbnb : Calendrier, Disponibilité, Synchroniser, Exporter. Copiez le lien et collez-le ici."} />
      </>}
    </FeuilleForme>
  );
}
export function Logements({ e }: { e: Espace }) {
  const [ajoute, setAjoute] = useState(false), [ouvert, setOuvert] = useState<string | null>(null), [modifie, setModifie] = useState<string | null>(null), relies = e.logements.filter((l) => l.has_ical).length, n = e.logements.length;
  const l = e.logements.find((x) => x.id === ouvert), m = e.logements.find((x) => x.id === modifie);
  return (
    <>
      <Scene id="el" lu={e} teinte={e.profil.primary} titre="Logements" sous={n ? `${n} logement${n > 1 ? "s" : ""} · ${relies} calendrier${relies > 1 ? "s" : ""} relié${relies > 1 ? "s" : ""}` : "Ajoutez votre premier logement"} haut={<View style={{ paddingHorizontal: 16, marginTop: 18 }}><Bouton genre="doux" icone="Plus" t="Ajouter un logement" onPress={() => setAjoute(true)} /></View>}>
        {!n ? <Rien icone="Building2" t="Aucun logement" s="Une adresse et un lien de calendrier, et les ménages se créent à chaque départ." /> : e.logements.map((x, i) => <Entre key={x.id} n={Math.min(i, 6)} style={{ marginTop: 14, paddingHorizontal: 16 }}><Fiche l={x} e={e} onPress={() => setOuvert(x.id)} /></Entre>)}
      </Scene>
      {ajoute && <FormeLogement e={e} ferme={() => setAjoute(false)} />}
      {m && <FormeLogement e={e} l={m} ferme={() => setModifie(null)} />}
      {l && <Detail e={e} l={l} ferme={() => setOuvert(null)} modifie={() => setModifie(l.id)} />}
    </>
  );
}
const Info = ({ icone, t, mal }: { icone: string; t: string; mal?: boolean }) => <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Icone nom={icone} t={16} c={mal ? "#b45309" : C.gris} /><T s={14} w={mal ? 600 : 400} c={mal ? "#8a4b00" : C.gris} style={{ flex: 1 }}>{t}</T></View>;
const calendrier = (l: Logement) => (!l.has_ical ? "Calendrier à relier" : l.last_sync_error ? "Le calendrier ne répond plus" : l.next_checkout ? null : "Calendrier relié, aucun départ connu");
function Fiche({ l, e, onPress }: { l: Logement; e: Espace; onPress: () => void }) {
  const c = calendrier(l), manque = l.linen_per_stay > 0 && l.linen_clean < l.linen_per_stay;
  return (
    <View style={[{ backgroundColor: "#fff", borderRadius: 26, borderCurve: "continuous" }, ombre]}><Appui nom={`${l.name}, ouvrir`} force={0.98} onPress={onPress} style={{ padding: 17, gap: 13 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 13 }}><Pastille nom={l.name} t={50} /><View style={{ flex: 1 }}><T s={18} w={700} numberOfLines={1}>{l.name}</T><T s={14} c={C.gris} numberOfLines={1}>{l.city || "Ville à compléter"}{l.price != null ? ` · ménage ${eur(l.price)} HT` : ""}</T></View><Icone nom="ChevronRight" t={19} c="#98a2b3" /></View>
      <View style={{ gap: 8 }}>
        <Info icone="CalendarDays" t={c ?? `Prochain départ : ${jour(l.next_checkout!, e.today).toLowerCase()}`} mal={!l.has_ical || !!l.last_sync_error} />
        {l.linen_per_stay > 0 && <Info icone="Shirt" t={`${l.linen_clean} parure${l.linen_clean > 1 ? "s" : ""} propre${l.linen_clean > 1 ? "s" : ""}`} mal={manque} />}
        {l.price == null && <Info icone="Hourglass" t="Tarif du ménage en attente chez ProClean" mal />}
      </View>
    </Appui></View>
  );
}
/** Tout ce qu'on fait sur un logement, sans le chercher. */
function Detail({ e, l, ferme, modifie }: { e: Espace; l: Logement; ferme: () => void; modifie: () => void }) {
  const safe = useSafeAreaInsets(), { fait, occupe } = useAction(), [propre, setPropre] = useState(l.linen_clean);
  const linge = async () => { const fd = new Formulaire(); fd.append("clean", String(propre)); await fait("partnerLinenAction", [e.token, l.id, fd], (u) => u.replace("v=linge", "v=logements")); };
  return (
    <Feuille ferme={ferme}>{(part) => {
      const ligne = (t: string, s: string, icone: string, f: () => void, fin?: boolean) => <View key={t} style={{ borderBottomWidth: fin ? 0 : 1, borderBottomColor: "#eef1f6" }}><Appui role="link" nom={`${t}. ${s}`} force={0.98} onPress={() => part(f)} style={{ flexDirection: "row", alignItems: "center", gap: 13, paddingHorizontal: 15, paddingVertical: 11, minHeight: 68 }}><View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: C.doux, alignItems: "center", justifyContent: "center" }}><Icone nom={icone} c={C.roi} t={20} /></View><View style={{ flex: 1 }}><T s={16} w={600}>{t}</T><T s={13} c={C.gris} numberOfLines={2} style={{ marginTop: 1, lineHeight: 18 }}>{s}</T></View><Icone nom="ChevronRight" t={18} c="#98a2b3" /></Appui></View>;
      return (
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 + safe.bottom, gap: 16 }} showsVerticalScrollIndicator={false}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 13, paddingHorizontal: 4 }}><Pastille nom={l.name} t={54} /><View style={{ flex: 1 }}><T s={22} w={700} numberOfLines={2}>{l.name}</T><T s={14} c={C.gris} numberOfLines={2}>{[l.address, l.postal_code, l.city].filter(Boolean).join(", ")}</T></View></View>
          <View style={{ backgroundColor: "#fff", borderRadius: 24, padding: 16, gap: 12 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}><View style={{ flex: 1 }}><T s={16} w={600}>Linge propre sur place</T><T s={13} c={C.gris}>{l.linen_per_stay ? `${l.linen_per_stay} parure${l.linen_per_stay > 1 ? "s" : ""} par séjour` : "Parures"}</T></View><Rond nom="Une parure de moins" icone="Minus" onPress={() => setPropre((n) => Math.max(0, n - 1))} /><T s={24} w={700} a="center" style={{ minWidth: 38 }} accessibilityLiveRegion="polite">{propre}</T><Rond nom="Une parure de plus" icone="Plus" onPress={() => setPropre((n) => Math.min(200, n + 1))} /></View>
            {propre !== l.linen_clean && <View style={{ opacity: occupe ? 0.6 : 1 }}><Bouton t={occupe ? "Un instant…" : "Enregistrer le linge"} onPress={() => void linge()} /></View>}
          </View>
          <View style={{ backgroundColor: "#fff", borderRadius: 24 }}>
            {ligne("Modifier le logement", l.has_ical ? "Adresse, accès, heure de départ, calendrier" : "Adresse, accès, et le calendrier à relier", "PenLine", modifie)}
            {ligne("Calendriers et dates bloquées", "Plusieurs plateformes, séjours privés, travaux", "CalendarDays", () => va(adresse(e, "calendriers")))}
            {ligne("Photos de référence et consignes", l.has_guide ? "Guide de ménage prêt, pièces, points d'attention" : "À faire une fois : le nettoyeur sait ce que vous attendez", "Camera", () => va(adresse(e, "logements", "&complet=1")))}
            {ligne("Y aller", "Ouvrir l'itinéraire dans Plans", "Navigation", () => va(`https://maps.apple.com/?q=${encodeURIComponent([l.address, l.postal_code, l.city].filter(Boolean).join(" "))}`), true)}
          </View>
        </ScrollView>);
    }}</Feuille>
  );
}
