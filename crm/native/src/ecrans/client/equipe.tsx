import { useState } from "react";
import { ScrollView, Switch, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feuille } from "../../natif/barre";
import { Champ, FeuilleForme, Segments } from "../../natif/champs";
import { Appui, Bouton, C, Entre, Icone, Pastille, Rond, T } from "../../natif/kit";
import { Complet, ecrire, numero, Rien, Scene, useAction } from "../../natif/scene";
import { va } from "../../pont/ecran";
import { adresse, Bloc, Titre } from "./commun";
import type { Espace, Membre } from "./donnees";

/** Inviter son entreprise de ménage ou un indépendant : un lien part par e-mail. */
export function Inviter({ e, ferme }: { e: Espace; ferme: () => void }) {
  return (
    <FeuilleForme titre="Inviter" sous="La personne reçoit un lien et utilise l'application PCE. Elle ne voit que vos ménages, et vous la payez vous-même." bouton="Envoyer l'invitation" action="partnerTeamAddAction" args={[e.token]} ferme={ferme} depart={{ kind: "entreprise", name: "", siret: "", email: "", phone: "" }}
      verifie={(v) => (v.name!.trim().length < 2 ? "Indiquez le nom." : v.siret!.replace(/\s/g, "").length !== 14 ? "Le SIRET a 14 chiffres." : !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email!.trim()) ? "L'adresse e-mail n'est pas complète." : null)}>
      {(v, met) => <>
        <Segments l={[{ k: "entreprise", t: "Entreprise" }, { k: "independant", t: "Indépendant" }]} choisi={v.kind!} onChoix={(x) => met("kind", x)} />
        <Champ nom={v.kind === "entreprise" ? "Nom de l'entreprise" : "Nom et prénom"} value={v.name} onChangeText={(x) => met("name", x)} />
        <Champ nom="SIRET" value={v.siret} onChangeText={(x) => met("siret", x)} keyboardType="number-pad" maxLength={18} aide="Contrôlé dans l'annuaire officiel des entreprises." />
        <Champ nom="E-mail" value={v.email} onChangeText={(x) => met("email", x)} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
        <Champ nom="Téléphone (facultatif)" value={v.phone} onChangeText={(x) => met("phone", x)} keyboardType="phone-pad" />
      </>}
    </FeuilleForme>
  );
}
const attend = (m: Membre, e: Espace) => (m.status !== "actif" ? "Suspendu" : m.docs.some((d) => d.expired) ? "Une pièce a expiré" : e.equipe!.settings.require_identity && !["verifie", "non_requis"].includes(m.identity) ? "Identité à vérifier" : e.equipe!.settings.require_training && !m.trained ? "Formation à faire" : m.docs.some((d) => d.soon) ? "Une pièce expire bientôt" : null);
export function EquipeVue({ e }: { e: Espace }) {
  const t = e.equipe!, [invite, setInvite] = useState(false), [ouvert, setOuvert] = useState<string | null>(null), { fait, occupe } = useAction(), actif = t.members.some((m) => m.status === "actif"), m = t.members.find((x) => x.id === ouvert), ligne = t.members.filter((x) => x.online).length;
  return (
    <>
      <Scene id="ee" lu={e} teinte={e.profil.primary} titre="Mon équipe" sous={t.members.length ? `${t.members.length} membre${t.members.length > 1 ? "s" : ""}${ligne ? ` · ${ligne} en ligne` : ""}` : "Votre entreprise ou un indépendant"} haut={<View style={{ paddingHorizontal: 16, marginTop: 18 }}><Bouton genre="doux" icone="UserPlus" t="Inviter un membre" onPress={() => setInvite(true)} /></View>}>
        {!t.members.length ? <Rien icone="Users" t="Personne pour l'instant" s="Invitez votre entreprise de ménage ou un indépendant. Sans équipe, le réseau ProClean s'occupe de vos logements." /> : (
          <Entre style={{ marginTop: 16, paddingHorizontal: 16 }}><Bloc>{t.members.map((x, i) => { const a = attend(x, e), tel = numero(x.phone); return (
            <View key={x.id} style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 14, paddingRight: 12, borderBottomWidth: i === t.members.length - 1 ? 0 : 1, borderBottomColor: "#eef1f6" }}>
              <View style={{ flex: 1 }}><Appui nom={`${x.name}, ouvrir`} force={0.98} onPress={() => setOuvert(x.id)} style={{ flexDirection: "row", alignItems: "center", gap: 13, minHeight: 78 }}>
                <View><Pastille nom={x.name} />{x.online && x.status === "actif" && <View style={{ position: "absolute", right: -2, bottom: -2, width: 15, height: 15, borderRadius: 15, backgroundColor: C.vert, borderWidth: 2.5, borderColor: "#fff" }} />}</View>
                <View style={{ flex: 1 }}><T s={16} w={600} numberOfLines={1}>{x.name}</T><T s={13} w={a ? 600 : 400} c={a ? "#8a4b00" : C.gris} numberOfLines={1} style={{ marginTop: 2 }}>{a ?? `${x.jobs_done} ménage${x.jobs_done > 1 ? "s" : ""} fait${x.jobs_done > 1 ? "s" : ""}`}</T></View>
              </Appui></View>
              {tel && <><Rond nom={`Appeler ${x.name}`} icone="Phone" c={C.vert} fond="#e7f7ee" onPress={() => va(`tel:${tel}`)} /><Rond nom={`Écrire à ${x.name} dans Messages`} icone="MessageCircle" onPress={() => ecrire(tel)} /></>}
            </View>); })}</Bloc></Entre>)}
        {t.listings.length > 0 && t.members.length > 0 && <Entre n={1} style={{ marginTop: 16, paddingHorizontal: 16 }}><Titre t="Qui fait le ménage ?" /><Bloc>{t.listings.map((l, i) => (
          <View key={l.id} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 15, minHeight: 68, borderBottomWidth: i === t.listings.length - 1 ? 0 : 1, borderBottomColor: "#eef1f6" }}><View style={{ flex: 1 }}><T s={16} w={600} numberOfLines={1}>{l.name}</T><T s={13} c={C.gris}>{l.own_team ? "Mon équipe" : "Réseau ProClean"}</T></View><Switch accessibilityLabel={`${l.name} : confié à mon équipe`} value={l.own_team} disabled={occupe || (!l.own_team && !actif)} trackColor={{ true: C.roi }} onValueChange={(on) => void fait("partnerTeamListingAction", [e.token, l.id, on])} /></View>))}</Bloc>
          <T s={13} c={C.gris} style={{ marginHorizontal: 8, marginTop: 8, lineHeight: 18 }}>Activé : ses ménages ne sont proposés qu&apos;à votre équipe, que vous payez directement.</T></Entre>}
        <Complet href={adresse(e, "equipe", "&complet=1")} t="Vérifications et pièces" />
      </Scene>
      {invite && <Inviter e={e} ferme={() => setInvite(false)} />}
      {m && <Fiche e={e} m={m} occupe={occupe} ferme={() => setOuvert(null)} change={() => void fait("partnerTeamStatusAction", [e.token, m.id, m.status !== "actif"])} />}
    </>
  );
}
function Fiche({ e, m, occupe, ferme, change }: { e: Espace; m: Membre; occupe: boolean; ferme: () => void; change: () => void }) {
  const safe = useSafeAreaInsets(), [sur, setSur] = useState(false), on = m.status === "actif";
  const ok = (t: string, bon: boolean) => <View key={t} style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 40 }}><Icone nom={bon ? "CheckCircle2" : "Clock"} c={bon ? C.vert : C.ambre} t={20} /><T s={15}>{t}</T></View>;
  return (
    <Feuille ferme={ferme}>{(part) => (
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 + safe.bottom, gap: 16 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 13, paddingHorizontal: 4 }}><Pastille nom={m.name} t={54} /><View style={{ flex: 1 }}><T s={22} w={700}>{m.name}</T><T s={14} c={C.gris} numberOfLines={1}>{m.kind === "entreprise" ? "Entreprise" : "Indépendant"} · {m.email}</T></View></View>
        <View style={{ backgroundColor: "#fff", borderRadius: 24, padding: 16 }}>{ok(m.siret_verified ? "SIRET vérifié" : "SIRET à confirmer", m.siret_verified)}{m.identity !== "non_requis" && ok(m.identity === "verifie" ? "Identité vérifiée" : "Identité pas encore vérifiée", m.identity === "verifie")}{e.equipe!.settings.require_training && ok(m.trained ? "Formation faite" : "Formation à faire", m.trained)}</View>
        <Bouton genre="doux" icone="FileText" t="Voir ses pièces" onPress={() => part(() => va(adresse(e, "equipe", "&complet=1")))} />
        {sur && on ? <T s={14} c={C.gris} a="center" style={{ lineHeight: 20 }}>{m.name} ne pourra plus prendre vos ménages. Vous pourrez réactiver son accès.</T> : null}
        <View style={{ opacity: occupe ? 0.6 : 1 }}><Bouton genre={on ? "rouge" : "plein"} t={on ? (sur ? "Confirmer la suspension" : "Suspendre") : "Réactiver"} onPress={() => { if (on && !sur) setSur(true); else part(change); }} /></View>
      </ScrollView>)}</Feuille>
  );
}
