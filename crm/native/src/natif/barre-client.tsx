import { useEffect, useState } from "react";
import { ScrollView, useWindowDimensions, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { deconnecte } from "../pont/actions";
import { va } from "../pont/ecran";
import { Feuille } from "./barre";
import { Appui, C, Icone, ombre, RESSORT, T, Verre, vibre } from "./kit";

const ONGLETS: [string, string, string][] = [["tableau", "Accueil", "Home"], ["menages", "Ménages", "ClipboardList"], ["logements", "Logements", "Building2"], ["equipe", "Équipe", "Users"]];
const AUTRES: Record<string, [string, string, string]> = { calendriers: ["Calendriers", "CalendarDays", "#7a3ff2"], factures: ["Factures", "Receipt", "#12a150"], linge: ["Linge", "Shirt", "#0891b2"], nettoyeurs: ["Nettoyeurs", "UserCheck", "#1d6fe0"], proprietaires: ["Propriétaires", "KeyRound", "#f79009"], marque: ["Ma marque", "Palette", "#e0457b"], api: ["Logiciel", "Plug", "#667085"] };

/** Barre du bas de l'espace client, la même sur les écrans natifs et sur les pages reprises du site. Elle ne montre que les rubriques ouvertes à ce compte. */
export function BarreClient({ token, vues, vue }: { token: string; vues: string[]; vue: string }) {
  const safe = useSafeAreaInsets(), { width } = useWindowDimensions(), [menu, setMenu] = useState(false);
  const l = ONGLETS.filter(([k]) => vues.includes(k)), larg = Math.min(width - 28, 420), un = (larg - 12) / (l.length + 1), ou = l.findIndex(([k]) => k === vue), x = useSharedValue(ou);
  useEffect(() => { x.value = withSpring(ou, RESSORT); }, [ou]); // eslint-disable-line react-hooks/exhaustive-deps
  const bulle = useAnimatedStyle(() => ({ transform: [{ translateX: Math.max(0, x.value) * un }], opacity: x.value < -0.5 ? 0 : 1 }));
  const href = (k: string) => `/partenaire/${token}?v=${k}`;
  const onglet = (nom: string, icone: string, on: boolean, f: () => void) => <View key={nom} style={{ width: un }}><Appui role="tab" nom={nom} actif={on} force={0.88} onPress={f} style={{ height: 54, alignItems: "center", justifyContent: "center", gap: 3 }}><Icone nom={icone} c={on ? C.roi : "#556079"} e={on ? 2.3 : 1.8} t={23} /><T s={11} w={on ? 700 : 500} c={on ? C.roi : "#556079"} maxFontSizeMultiplier={1}>{nom}</T></Appui></View>;
  return (
    <>
      <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: Math.max(12, safe.bottom - 6), alignItems: "center", zIndex: 30 }}>
        <View style={[{ borderRadius: 34 }, ombre, { shadowOpacity: 0.18 }]}><Verre style={{ width: larg, height: 66, borderRadius: 34, padding: 5, flexDirection: "row" }}>
          <Animated.View style={[{ position: "absolute", left: 5, top: 5, width: un, height: 54, borderRadius: 28, backgroundColor: "rgba(0,74,173,0.11)" }, bulle]} />
          {l.map(([k, nom, icone]) => onglet(nom, icone, k === vue, () => va(href(k))))}{onglet("Menu", "LayoutGrid", ou < 0, () => setMenu(true))}
        </Verre></View>
      </View>
      {menu && <Feuille ferme={() => setMenu(false)}>{(part) => {
        const ligne = (nom: string, icone: string, f: () => void, c: string = C.encre) => <Appui key={nom} role="link" nom={nom} force={0.98} onPress={() => part(f)} style={{ minHeight: 54, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 12 }}><Icone nom={icone} t={20} c={c} /><T s={16} w={500} c={c} style={{ flex: 1 }}>{nom}</T></Appui>;
        return (
          <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 + safe.bottom, gap: 18 }} showsVerticalScrollIndicator={false}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>{Object.entries(AUTRES).filter(([k]) => vues.includes(k)).map(([k, [nom, icone, c]]) => (
              <View key={k} style={{ width: (width - 42) / 2 }}><Appui role="link" nom={nom} onPress={() => { vibre.cran(); part(() => va(href(k))); }} style={{ borderRadius: 24, borderCurve: "continuous", backgroundColor: "#fff", padding: 16, gap: 12, minHeight: 104, justifyContent: "space-between" }}><View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: c, alignItems: "center", justifyContent: "center" }}><Icone nom={icone} c="#fff" t={21} /></View><T s={16} w={600} numberOfLines={1}>{nom}</T></Appui></View>))}</View>
            <View style={{ backgroundColor: "#fff", borderRadius: 24, overflow: "hidden" }}>
              {ligne("Changer d'espace", "ArrowLeftRight", () => va("/connexion?choisir=1"))}{ligne("Nous écrire", "Mail", () => va("mailto:contact@procleanempire.com"))}{ligne("Supprimer mon accès", "Trash2", () => va(`mailto:contact@procleanempire.com?subject=${encodeURIComponent("Supprimer mon accès")}`))}{ligne("Confidentialité", "ShieldCheck", () => va("/confidentialite"))}{ligne("Se déconnecter", "LogOut", () => void deconnecte(token), C.rouge)}
            </View>
          </ScrollView>);
      }}</Feuille>}
    </>
  );
}
