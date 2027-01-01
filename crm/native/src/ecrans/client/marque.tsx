import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { Image, View } from "react-native";
import { Champ } from "../../natif/champs";
import { Appui, Bouton, C, Carte, Entre, Icone, T, vibre } from "../../natif/kit";
import { Scene, useAction } from "../../natif/scene";
import { Formulaire } from "../../pont/formulaire";
import type { Espace } from "./donnees";

const COULEURS = ["#004aad", "#0f766e", "#15803d", "#7c3aed", "#be185d", "#b42318", "#b45309", "#14213d"], MAX = 300 * 1024;
type Logo = { uri: string; base64: string; type: string };
/** Le logo, le nom et les couleurs de la conciergerie, réglés depuis le téléphone. */
export function Marque({ e }: { e: Espace }) {
  const p = e.profil, [nom, setNom] = useState(p.display_name), [couleur, setCouleur] = useState(p.primary.toLowerCase()), [logo, setLogo] = useState<Logo | null>(null), [retire, setRetire] = useState(false), [err, setErr] = useState(""), { fait, occupe } = useAction();
  const image = logo?.uri ?? (retire ? null : p.logo);
  const choisit = async () => {
    setErr("");
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: "images", quality: 0.5, base64: true, allowsEditing: true, aspect: [1, 1], exif: false }), a = r.canceled ? null : r.assets[0];
    if (!a?.base64) return;
    const type = a.mimeType && /^image\/(png|jpeg|webp)$/.test(a.mimeType) ? a.mimeType : a.base64.startsWith("/9j/") ? "image/jpeg" : a.base64.startsWith("iVBOR") ? "image/png" : null;
    if (!type) { setErr("Choisissez une image PNG ou JPEG."); return; }
    if (a.base64.length * 0.75 > MAX) { setErr("Cette image est trop lourde (300 Ko au plus). Recadrez-la ou choisissez-en une plus petite."); return; }
    setLogo({ uri: a.uri, base64: a.base64, type }); setRetire(false);
  };
  const enregistre = () => {
    if (!/^#[0-9a-f]{6}$/.test(couleur)) { setErr("La couleur s'écrit # suivi de 6 caractères, par exemple #004aad."); return; }
    setErr(""); const fd = new Formulaire();
    fd.append("display_name", nom); fd.append("primary_color", couleur); fd.append("accent_color", p.accent);
    if (logo) fd.append("logo", { __fichier: { nom: "logo", type: logo.type, base64: logo.base64 } }); else if (retire) fd.append("remove_logo", "on");
    void fait("partnerBrandAction", [e.token, fd]);
  };
  return (
    <Scene id="eb" lu={e} teinte={/^#[0-9a-f]{6}$/.test(couleur) ? couleur : p.primary} titre={nom || p.name} sous="Ce que voient vos propriétaires et votre équipe" haut={
      <View style={{ alignItems: "center", marginTop: 22, marginBottom: 6 }}><Appui nom="Choisir mon logo" onPress={() => void choisit()} style={{ width: 128, height: 128, borderRadius: 38, borderCurve: "continuous", backgroundColor: "#fff", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>{image ? <Image source={{ uri: image }} style={{ width: 108, height: 108 }} resizeMode="contain" accessibilityIgnoresInvertColors /> : <View style={{ alignItems: "center", gap: 6 }}><Icone nom="Camera" c={C.roi} t={30} /><T s={13} w={600} c={C.roi}>Mon logo</T></View>}</Appui></View>}>
      <View style={{ paddingHorizontal: 16, marginTop: 16, gap: 14 }}>
        <Entre><Carte style={{ gap: 18 }}>
          <Champ nom="Nom affiché" value={nom} onChangeText={setNom} maxLength={60} />
          <View style={{ gap: 10 }}><T s={14} w={600}>Couleur</T><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>{COULEURS.map((c, i) => <Appui key={c} role="tab" nom={`Couleur ${i + 1}`} actif={c === couleur} onPress={() => { vibre.cran(); setCouleur(c); }} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: c, alignItems: "center", justifyContent: "center" }}>{c === couleur ? <Icone nom="Check" c="#fff" e={3} /> : null}</Appui>)}</View></View>
          <Champ nom="Ou votre code couleur" value={couleur} onChangeText={(x) => setCouleur(x.toLowerCase().trim())} autoCapitalize="none" autoCorrect={false} maxLength={7} />
        </Carte></Entre>
        {(logo || (p.logo && !retire)) ? <Bouton genre="doux" icone="Trash2" t="Retirer le logo" onPress={() => { setLogo(null); setRetire(!!p.logo); }} /> : null}
        {err ? <T s={14} w={600} c={C.rouge} a="center" accessibilityLiveRegion="polite">{err}</T> : null}
        <View style={{ opacity: occupe ? 0.6 : 1 }}><Bouton t={occupe ? "Un instant…" : "Enregistrer"} onPress={enregistre} /></View>
      </View>
    </Scene>
  );
}
