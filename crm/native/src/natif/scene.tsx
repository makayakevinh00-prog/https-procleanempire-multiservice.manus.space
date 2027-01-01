import { useEffect, useRef, useState, type ReactNode } from "react";
import { Alert, RefreshControl, useWindowDimensions, View } from "react-native";
import Animated, { interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { appelle } from "../pont/actions";
import { useEcran, va } from "../pont/ecran";
import { Appui, C, Entre, Icone, Nuit, T, vibre } from "./kit";

/** Un écran natif (PCE Gestion, espace des propriétaires) : un haut couleur nuit qui recule au défilement, puis le contenu. Tirer vers le bas relit les données. */
export function Scene({ id, teinte, titre, sous, plus, haut, children, lu }: { id: string; teinte?: string; titre: string; sous?: string; plus?: { nom: string; href: string }; haut: ReactNode; children: ReactNode; /** change quand de nouvelles données arrivent */ lu: unknown }) {
  const safe = useSafeAreaInsets(), ecran = useEcran(), y = useSharedValue(0), [tire, setTire] = useState(false), { width } = useWindowDimensions();
  useEffect(() => setTire(false), [lu]);
  const defile = useAnimatedScrollHandler((e) => { y.value = e.contentOffset.y; });
  const recul = useAnimatedStyle(() => ({ transform: [{ translateY: Math.max(0, y.value) * 0.12 }], opacity: interpolate(y.value, [0, 380], [1, 0.3], "clamp") }));
  return (
    <Animated.ScrollView onScroll={defile} scrollEventThrottle={16} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" style={{ flex: 1, backgroundColor: C.fond }} contentContainerStyle={{ paddingBottom: 130 + safe.bottom, minHeight: "100%" }} showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl tintColor="#fff" refreshing={tire} progressViewOffset={safe.top} onRefresh={() => { setTire(true); vibre.leger(); ecran?.refresh(); setTimeout(() => setTire(false), 6000); }} />}>
      <View style={{ overflow: "hidden", borderBottomLeftRadius: 38, borderBottomRightRadius: 38, paddingTop: safe.top + 62, paddingBottom: 20 }}>
        <Nuit id={id} teinte={teinte} />
        <Animated.View style={[{ width }, recul]}>
          <Entre style={{ paddingHorizontal: 22, flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ flex: 1 }}><T marque s={27} c="#fff" numberOfLines={1} adjustsFontSizeToFit>{titre}</T>{sous ? <T s={14} c="rgba(255,255,255,0.72)" style={{ marginTop: 3 }}>{sous}</T> : null}</View>
            {plus && <Appui nom={plus.nom} force={0.88} onPress={() => va(plus.href)} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" }}><Icone nom="Plus" c={C.roi} t={24} e={2.4} /></Appui>}
          </Entre>
          {haut}
        </Animated.View>
      </View>
      {children}
    </Animated.ScrollView>
  );
}
/** Lance une action du CRM sans pouvoir la lancer deux fois, et dit clairement si elle a échoué. */
export function useAction() {
  const pris = useRef(false), [occupe, setOccupe] = useState(false), ecran = useEcran();
  const fait = async (action: string, args: unknown[], suite?: (url: string) => string | null) => {
    if (pris.current) return; pris.current = true; setOccupe(true);
    try { const r = await appelle(action, args, suite); if (r?.__panne) { Alert.alert("Pas enregistré", r.error); ecran?.refresh(); } return r; } finally { pris.current = false; setOccupe(false); }
  };
  return { fait, occupe };
}
/** Lien vers la page complète du CRM : tout ce qui n'est pas sur l'écran rapide reste à un geste. */
export const Complet = ({ href, t }: { href: string; t: string }) => <Appui role="link" nom={t} force={0.97} onPress={() => va(href)} style={{ marginHorizontal: 16, marginTop: 22, minHeight: 52, borderRadius: 20, paddingHorizontal: 18, backgroundColor: "#fff", flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}><T s={15} w={600} c={C.roi}>{t}</T><Icone nom="ChevronRight" t={18} c={C.roi} /></Appui>;
export const Rien = ({ icone, t, s }: { icone: string; t: string; s?: string }) => <Entre style={{ alignItems: "center", paddingVertical: 44, paddingHorizontal: 40 }}><View style={{ width: 64, height: 64, borderRadius: 22, backgroundColor: C.doux, alignItems: "center", justifyContent: "center" }}><Icone nom={icone} c={C.vif} t={28} /></View><T s={17} w={700} a="center" style={{ marginTop: 14 }}>{t}</T>{s ? <T s={14} c={C.gris} a="center" style={{ marginTop: 5, lineHeight: 20 }}>{s}</T> : null}</Entre>;
/** Numéro prêt pour le téléphone ou Messages. */
export const numero = (t: string | null | undefined) => { const x = (t ?? "").replace(/[^\d+]/g, ""); return x.length >= 6 ? x : null; };
/** Ouvre Messages (iMessage ou SMS) avec un texte prêt. Rien ne part sans que la personne appuie sur Envoyer. */
export const ecrire = (tel: string | null, texte?: string) => va(`sms:${tel ?? ""}${texte ? `&body=${encodeURIComponent(texte)}` : ""}`);
