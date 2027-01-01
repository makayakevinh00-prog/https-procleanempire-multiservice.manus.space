import { useState } from "react";
import { ScrollView, TextInput, View, type TextInputProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { appelle } from "../pont/actions";
import { Formulaire } from "../pont/formulaire";
import { decoupe } from "../pont/ecran";
import { Feuille } from "./barre";
import { Appui, Bouton, C, Icone, T, vibre } from "./kit";

/** Champ de saisie : le nom au-dessus, l'aide en dessous, le bord s'allume quand on écrit. */
export function Champ({ nom, aide, ...p }: { nom: string; aide?: string } & TextInputProps) {
  const [on, setOn] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <T s={14} w={600}>{nom}</T>
      <TextInput accessibilityLabel={nom} placeholderTextColor="#98a2b3" maxFontSizeMultiplier={1.25} {...p} onFocus={() => setOn(true)} onBlur={() => setOn(false)}
        style={[{ minHeight: p.multiline ? 92 : 52, borderRadius: 18, borderCurve: "continuous", borderWidth: 1.5, borderColor: on ? C.vif : "#e1e7f1", backgroundColor: "#fff", paddingHorizontal: 15, paddingVertical: p.multiline ? 13 : 0, fontFamily: "Inter_500Medium", fontSize: 16, color: C.encre, textAlignVertical: p.multiline ? "top" : "center" }, { outlineStyle: "none" } as object]} />
      {aide ? <T s={13} c={C.gris} style={{ lineHeight: 18 }}>{aide}</T> : null}
    </View>
  );
}
/** Deux ou trois choix côte à côte. */
export function Segments({ nom, l, choisi, onChoix }: { nom?: string; l: { k: string; t: string }[]; choisi: string; onChoix: (k: string) => void }) {
  return (
    <View style={{ gap: 6 }}>{nom ? <T s={14} w={600}>{nom}</T> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{l.map((x) => { const on = x.k === choisi; return (
        <Appui key={x.k} role="tab" nom={x.t} actif={on} onPress={() => { vibre.cran(); onChoix(x.k); }} style={{ minHeight: 46, borderRadius: 16, paddingHorizontal: 16, alignItems: "center", justifyContent: "center", backgroundColor: on ? C.roi : "#fff" }}><T s={15} w={600} c={on ? "#fff" : C.encre}>{x.t}</T></Appui>); })}</View>
    </View>
  );
}
export type Saisie = Record<string, string>;
/**
 * Formulaire dans une feuille. Une erreur reste affichée à côté du bouton et rien de ce qui est écrit n'est perdu ; la feuille se ferme quand le site a dit oui.
 * Deux appuis rapides n'envoient qu'une demande.
 */
export function FeuilleForme({ titre, sous, bouton, depart, action, args, verifie, ferme, children }: { titre: string; sous?: string; bouton: string; depart: Saisie; action: string; args: unknown[]; verifie: (v: Saisie) => string | null; ferme: () => void; children: (v: Saisie, met: (k: string, x: string) => void) => React.ReactNode }) {
  const safe = useSafeAreaInsets(), [v, setV] = useState(depart), [occupe, setOccupe] = useState(false), [err, setErr] = useState("");
  const envoie = async (part: (f: () => void) => void) => {
    if (occupe) return;
    const e = verifie(v); if (e) { setErr(e); return; }
    setErr(""); setOccupe(true);
    const fd = new Formulaire(); for (const [k, x] of Object.entries(v)) if (x !== "") fd.append(k, x);
    const r = await appelle(action, [...args, fd], (u) => (decoupe(u).query.error ? null : u)), e2 = r?.__panne ? r.error : r?.vers ? decoupe(r.vers).query.error : null;
    setOccupe(false);
    if (e2) setErr(e2); else { vibre.bravo(); part(() => undefined); }
  };
  return (
    <Feuille ferme={ferme}>{(part) => (
      <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 24 + safe.bottom, gap: 16 }} showsVerticalScrollIndicator={false}>
        <View style={{ gap: 4 }}><T s={25} w={700}>{titre}</T>{sous ? <T s={15} c={C.gris} style={{ lineHeight: 21 }}>{sous}</T> : null}</View>
        {children(v, (k, x) => setV((a) => ({ ...a, [k]: x })))}
        {err ? <View accessibilityLiveRegion="polite" style={{ flexDirection: "row", gap: 10, alignItems: "center", borderRadius: 18, backgroundColor: "#fdecea", padding: 14 }}><Icone nom="OctagonAlert" c={C.rouge} t={20} /><T s={14} w={500} c="#8a1c12" style={{ flex: 1, lineHeight: 19 }}>{err}</T></View> : null}
        <View style={{ opacity: occupe ? 0.6 : 1 }}><Bouton t={occupe ? "Un instant…" : bouton} onPress={() => void envoie(part)} /></View>
      </ScrollView>)}
    </Feuille>
  );
}
