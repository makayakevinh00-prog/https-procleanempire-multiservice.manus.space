import { useEffect, useRef, useState } from "react";
import { RefreshControl, useWindowDimensions, View } from "react-native";
import Animated, { interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withSpring, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Anneaux } from "../natif/anneaux";
import { Immeuble } from "../natif/immeuble";
import { Appui, C, Carte, Compte, Entre, eur, Icone, Nuit, ombre, T, Verre, vibre } from "../natif/kit";
import { useEcran, va } from "../pont/ecran";
import { createClient } from "../pont/gestion/supabase";
/** Ce que lib/accueil rend et que cet écran affiche (un test vérifie que les noms existent toujours). */
type Jour = { date: string; weekday: string; day: string; today: boolean; items: { id: string; time: string | null; title: string; client: string; done: boolean }[] };
type Donnees = {
  greeting: string; prenom: string; dateLabel: string; monthName: (k: string) => string; series: { key: string; value: number }[]; parMois: Record<string, { id: string; label: string; value: number }[]>;
  ttc12: number; outstanding: number; billedMonth: number; mrr: number; late: unknown[]; activeClients: unknown[]; cl: { status: string }[]; hourly: { rate: number | null }; cockpit: { goal: { target: number | null }; week: Jour[] };
};
/* eslint-disable @typescript-eslint/no-require-imports */
const { loadAccueil } = require("site/lib/accueil") as { loadAccueil: (sb: unknown) => Promise<Donnees> };
const { palierState } = require("site/lib/domain/palier") as { palierState: (n: number) => { cible: { seuil: number; action: string }; rang: number; pct: number; reste: number; termine: boolean } };

/** L'accueil de PCE Gestion : les mêmes chiffres que le site (lib/accueil), présentés comme une application iPhone. */
/** Chiffres inventés, pour voir cet écran sur l'iPhone simulé sans compte. Jamais dans une version envoyée (voir eas.json et le test). */
const ESSAI = process.env.EXPO_PUBLIC_ESSAI === "1";
// Sur l'iPhone simulé, l'application passe seule d'un écran à l'autre, pour que chacun soit photographié et lu.
if (ESSAI) { let i = 0; const ECRANS = ["/clients", "/planning", "/factures", "/", "/"], suivant = () => { va(ECRANS[i++ % ECRANS.length]!); setTimeout(suivant, 20_000); }; setTimeout(suivant, 65_000); } // en boucle : une photo lente peut manquer un passage
export default async function Accueil() { if (ESSAI) return <Vue d={demo()} />; const d = await loadAccueil(createClient()); return <Vue d={d} />; }

function demo(): Donnees {
  const M = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"], v = [1200, 1650, 1500, 2100, 2600, 2400, 3100, 3600, 3300, 4200, 4700, 5200], series = v.map((value, i) => ({ key: `2026-${String(i + 1).padStart(2, "0")}`, value }));
  return { greeting: "Bonjour", prenom: "Camille", dateLabel: "jeudi 31 décembre 2026", monthName: (k) => M[Number(k.slice(5)) - 1]!, series, parMois: Object.fromEntries(series.map((s) => [s.key, [{ id: "a", label: "Atelier Bleu", value: s.value * 0.6 }, { id: "b", label: "Cabinet Horizon", value: s.value * 0.4 }]])), ttc12: 40000, outstanding: 6000, billedMonth: 5200, mrr: 4300, late: [], activeClients: Array(12), cl: [], hourly: { rate: 31 },
    cockpit: { goal: { target: 6000 }, week: ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"].map((weekday, i) => ({ date: `j${i}`, weekday, day: String(i < 4 ? 28 + i : i - 3), today: i === 3, items: i < 5 ? [{ id: `m${i}`, time: "09h00", title: "Ménage", client: "Atelier Bleu", done: i < 3 }] : [] })) } };
}

const maj = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

function Vue({ d }: { d: Donnees }) {
  // Essai : l'accueil descend et remonte tout seul, sans arrêt, pour photographier aussi ce qui commence sous la barre du bas.
  const vue = useRef<Animated.ScrollView>(null);
  useEffect(() => { if (!ESSAI) return; let bas = false; const t = setInterval(() => { bas = !bas; vue.current?.scrollTo({ y: bas ? 320 : 0, animated: true }); }, 10_000); return () => clearInterval(t); }, []);
  const safe = useSafeAreaInsets(), { width } = useWindowDimensions(), ecran = useEcran(), y = useSharedValue(0);
  const dernier = d.series.length - 1, [i, setI] = useState(d.series[dernier]!.value > 0 || d.series[dernier - 1]!.value === 0 ? dernier : dernier - 1), [tire, setTire] = useState(false);
  useEffect(() => setTire(false), [d]);
  const m = d.series[i]!, avant = i > 0 ? d.series[i - 1]!.value : 0, ecart = avant > 0 ? Math.round(((m.value - avant) / avant) * 100) : null, qui = d.parMois[m.key] ?? [];
  const defile = useAnimatedScrollHandler((e) => { y.value = e.contentOffset.y; });
  // Le haut reste un peu en arrière quand on fait défiler : l'immeuble garde de la profondeur.
  const recul = useAnimatedStyle(() => ({ transform: [{ translateY: Math.max(0, y.value) * 0.12 }, { scale: y.value < 0 ? 1 - y.value / 420 : 1 }], opacity: interpolate(y.value, [0, 420], [1, 0.25], "clamp") }));
  const but = d.cockpit.goal.target ?? 0, faits = d.cockpit.week.flatMap((j) => j.items), fini = faits.filter((x) => x.done).length, rentre = d.ttc12 > 0 ? 1 - d.outstanding / d.ttc12 : 0, p = palierState(d.mrr);
  const plein = but > 0 && d.billedMonth >= but;
  useEffect(() => { if (plein) vibre.bravo(); }, [plein]);
  return (
    <Animated.ScrollView ref={vue} onScroll={defile} scrollEventThrottle={16} style={{ flex: 1, backgroundColor: C.fond }} contentContainerStyle={{ paddingBottom: 130 + safe.bottom }} showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl tintColor="#fff" refreshing={tire} progressViewOffset={safe.top} onRefresh={() => { setTire(true); vibre.leger(); ecran?.refresh(); setTimeout(() => setTire(false), 6000); }} />}>
      <View style={{ overflow: "hidden", borderBottomLeftRadius: 38, borderBottomRightRadius: 38, paddingTop: safe.top + 66, paddingBottom: 22 }}>
        <Nuit id="haut" />
        <View style={{ paddingHorizontal: 22 }}>
          <Entre><T marque s={25} c="#fff">{d.greeting}, {d.prenom}</T><T s={13} c="rgba(255,255,255,0.68)" style={{ marginTop: 3 }}>{maj(d.dateLabel)}</T></Entre>
          <Entre n={1} style={{ marginTop: 20, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" }}>
            <View>
              <T s={13} w={600} c={C.pale}>{maj(d.monthName(m.key))} {m.key.slice(0, 4)}{i === dernier ? " · en cours" : ""}</T>
              <Compte v={m.value} s={42} w={700} c="#fff" style={{ marginTop: 2 }} />
            </View>
            {ecart != null && <View style={{ flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 99, paddingHorizontal: 11, paddingVertical: 6, marginBottom: 8, backgroundColor: ecart >= 0 ? "rgba(52,211,153,0.2)" : "rgba(255,255,255,0.13)" }}><View style={{ transform: [{ scaleY: ecart >= 0 ? 1 : -1 }] }}><Icone nom="TrendingUp" t={14} c={ecart >= 0 ? "#6ee7b7" : "#fff"} /></View><T s={13} w={600} c={ecart >= 0 ? "#6ee7b7" : "#fff"}>{ecart > 0 ? "+" : ""}{ecart} %</T></View>}
          </Entre>
        </View>
        <Animated.View style={[{ marginTop: -18, alignItems: "center" }, recul]}><Immeuble valeurs={d.series.map((s) => s.value)} noms={d.series.map((s) => d.monthName(s.key))} choisi={i} onChoix={setI} largeur={width} /></Animated.View>
        <View style={{ paddingHorizontal: 16, marginTop: -14 }}>
          <Verre sombre style={{ borderRadius: 22, padding: 14 }}>
            {qui.length ? qui.slice(0, 3).map((c, k) => <Ligne key={c.id} nom={c.label} v={c.value} max={qui[0]!.value} k={k} onPress={() => va(`/clients/${c.id}`)} />) : <T s={14} c="rgba(255,255,255,0.75)" a="center" style={{ paddingVertical: 8 }}>Aucune facture ce mois-là. Glissez le doigt sur l'immeuble.</T>}
          </Verre>
        </View>
      </View>

      <View style={{ paddingHorizontal: 16, gap: 16, marginTop: 16 }}>
        <Entre n={2}><Appui nom="Objectifs" force={0.98} onPress={() => va("/factures")}><Carte style={{ flexDirection: "row", alignItems: "center", gap: 18 }}>
          <Anneaux l={[{ part: but ? d.billedMonth / but : 0, de: "#5b9bff", a: "#004aad" }, { part: rentre, de: "#5ee2a0", a: "#12a150" }, { part: faits.length ? fini / faits.length : 0, de: "#ffd27a", a: "#f79009" }]} />
          <View style={{ flex: 1, gap: 11 }}>
            <Repere c={C.vif} t="Objectif du mois" v={but ? `${eur(d.billedMonth)} sur ${eur(but)}` : "À fixer"} />
            <Repere c={C.vert} t="Encaissé sur 12 mois" v={`${Math.round(rentre * 100)} %`} />
            <Repere c={C.ambre} t="Passages de la semaine" v={faits.length ? `${fini} fait${fini > 1 ? "s" : ""} sur ${faits.length}` : "Aucun prévu"} />
          </View>
        </Carte></Appui></Entre>
      </View>

      <Entre n={3} style={{ marginTop: 26 }}><Titre t="Cette semaine" lien="Planning" va="/planning" /><Semaine l={d.cockpit.week} largeur={width} /></Entre>

      <View style={{ paddingHorizontal: 16, marginTop: 24, gap: 12 }}>
        <Entre n={4} style={{ flexDirection: "row", gap: 12 }}>
          <Tuile icone="Receipt" c={C.rouge} t="À encaisser" v={d.outstanding} s={d.late.length ? `${d.late.length} en retard` : "Aucun retard"} alerte={d.late.length > 0} href="/factures?statut=en_retard" />
          <Tuile icone="Repeat" c={C.vif} t="Sous contrat" v={d.mrr} s="chaque mois, HT" href="/clients" />
        </Entre>
        <Entre n={5} style={{ flexDirection: "row", gap: 12 }}>
          <Tuile icone="Users" c="#7a3ff2" t="Clients actifs" v={d.activeClients.length} f={(n) => String(Math.round(n))} s={`${d.cl.filter((c) => c.status === "prospect").length} à convaincre`} href="/clients" />
          <Tuile icone="Clock" c={C.ambre} t="Payé de l'heure" v={d.hourly.rate ?? 0} f={d.hourly.rate == null ? () => "—" : eur} s={d.hourly.rate == null ? "Heures à renseigner" : "HT, sur vos contrats"} href="/missions" />
        </Entre>
        <Entre n={6}><Palier p={p} mrr={d.mrr} /></Entre>
      </View>
    </Animated.ScrollView>
  );
}

const Titre = ({ t, lien, va: u }: { t: string; lien: string; va: string }) => <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 22, marginBottom: 12 }}><T s={21} w={700}>{t}</T><Appui role="link" onPress={() => va(u)}><T s={15} w={600} c={C.vif} style={{ paddingVertical: 6 }}>{lien}</T></Appui></View>;
const Repere = ({ c, t, v }: { c: string; t: string; v: string }) => <View style={{ flexDirection: "row", gap: 9 }}><View style={{ width: 9, height: 9, borderRadius: 9, backgroundColor: c, marginTop: 4 }} /><View style={{ flex: 1 }}><T s={12} c={C.gris}>{t}</T><T s={15} w={600} style={{ marginTop: 1 }}>{v}</T></View></View>;

/** Un client du mois choisi : la barre glisse vers sa nouvelle longueur à chaque mois. */
function Ligne({ nom, v, max, k, onPress }: { nom: string; v: number; max: number; k: number; onPress: () => void }) {
  const l = useSharedValue(0), st = useAnimatedStyle(() => ({ width: `${l.value}%` }));
  useEffect(() => { l.value = withSpring((v / max) * 100, { damping: 18, stiffness: 120 }); }, [v, max]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Appui role="link" nom={`${nom}, ${eur(v)}`} onPress={onPress} style={{ paddingVertical: 7, marginTop: k ? 4 : 0 }}><View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10 }}><T s={14} w={500} c="#fff" numberOfLines={1} style={{ flex: 1 }}>{nom}</T><T s={14} w={600} c="#fff">{eur(v)}</T></View><View style={{ height: 5, borderRadius: 5, backgroundColor: "rgba(255,255,255,0.14)", marginTop: 7 }}><Animated.View style={[{ height: 5, borderRadius: 5, backgroundColor: k ? C.pale : C.ciel }, st]} /></View></Appui>;
}

/** Les sept jours défilent en relief : la carte du milieu est devant, les autres tournent légèrement. */
function Semaine({ l, largeur }: { l: Jour[]; largeur: number }) {
  const carte = Math.min(264, largeur * 0.68), pas = carte + 12, x = useSharedValue(0), ref = useRef<any>(null), auj = Math.max(0, l.findIndex((j) => j.today)), cran = useRef(auj);
  const on = useAnimatedScrollHandler((e) => { x.value = e.contentOffset.x; });
  return (
    <Animated.ScrollView ref={ref} horizontal onScroll={on} scrollEventThrottle={16} snapToInterval={pas} decelerationRate="fast" showsHorizontalScrollIndicator={false} contentOffset={{ x: auj * pas, y: 0 }} onLayout={() => ref.current?.scrollTo({ x: auj * pas, animated: false })}
      onMomentumScrollEnd={(e) => { const n = Math.round(e.nativeEvent.contentOffset.x / pas); if (n !== cran.current) { cran.current = n; vibre.cran(); } }} contentContainerStyle={{ paddingHorizontal: (largeur - carte) / 2, gap: 12, paddingVertical: 8 }}>
      {l.map((j, i) => <CarteJour key={j.date} j={j} i={i} x={x} pas={pas} l={carte} />)}
    </Animated.ScrollView>
  );
}
function CarteJour({ j, i, x, pas, l }: { j: Jour; i: number; x: SharedValue<number>; pas: number; l: number }) {
  const st = useAnimatedStyle(() => { const d = x.value / pas - i; return { transform: [{ perspective: 800 }, { rotateY: `${interpolate(d, [-1, 0, 1], [-20, 0, 20], "clamp")}deg` }, { scale: interpolate(Math.abs(d), [0, 1], [1, 0.9], "clamp") }] }; });
  const c = j.today ? "#fff" : C.encre, faits = j.items.filter((k) => k.done).length;
  return (
    <Animated.View style={[{ width: l, height: 178, borderRadius: 26, borderCurve: "continuous", backgroundColor: C.carte, overflow: "hidden" }, ombre, st]}>
      {j.today && <Nuit id="jour" />}
      <View style={{ padding: 18, flex: 1 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}><View style={{ flexDirection: "row", alignItems: "baseline", gap: 7 }}><T s={28} w={700} c={c}>{j.day}</T><T s={14} w={600} c={j.today ? C.pale : C.gris}>{j.today ? "Aujourd'hui" : maj(j.weekday)}</T></View>{j.items.length > 0 && <T s={13} w={600} c={j.today ? "#fff" : C.vif}>{faits}/{j.items.length}</T>}</View>
        <View style={{ marginTop: 10, gap: 4, flex: 1 }}>
          {j.items.slice(0, 3).map((k) => <Appui key={k.id} role="link" nom={`${k.time ?? ""} ${k.client}`} onPress={() => va(`/missions/${k.id}`)} style={{ flexDirection: "row", alignItems: "center", gap: 9, minHeight: 32 }}><View style={{ width: 20, height: 20, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: k.done ? C.vert : j.today ? "rgba(255,255,255,0.18)" : C.doux }}>{k.done && <Icone nom="Check" t={12} c="#fff" e={3} />}</View><T s={13} w={600} c={j.today ? C.pale : C.gris}>{k.time ?? "—"}</T><T s={14} w={500} c={c} numberOfLines={1} style={{ flex: 1 }}>{k.client || k.title}</T></Appui>)}
          {!j.items.length && <T s={14} c={j.today ? C.pale : C.gris} style={{ marginTop: 14 }}>Rien de prévu</T>}
          {j.items.length > 3 && <T s={12} w={600} c={j.today ? C.pale : C.vif}>+ {j.items.length - 3} autres</T>}
        </View>
      </View>
    </Animated.View>
  );
}
function Tuile({ icone, c, t, v, s, f, href, alerte }: { icone: string; c: string; t: string; v: number; s: string; f?: (n: number) => string; href: string; alerte?: boolean }) {
  return <View style={{ flex: 1 }}><Appui nom={`${t}, ${(f ?? eur)(v)}, ${s}`} onPress={() => va(href)}><Carte style={{ minHeight: 138, justifyContent: "space-between" }}><View style={{ width: 38, height: 38, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: `${c}1c` }}><Icone nom={icone} c={c} t={20} /></View><View style={{ marginTop: 12 }}><T s={13} c={C.gris}>{t}</T><Compte v={v} f={f} s={24} w={700} style={{ marginTop: 2 }} /><T s={12} w={alerte ? 600 : 400} c={alerte ? C.rouge : C.gris} style={{ marginTop: 3 }}>{s}</T></View></Carte></Appui></View>;
}
function Palier({ p, mrr }: { p: ReturnType<typeof palierState>; mrr: number }) {
  const l = useSharedValue(0), st = useAnimatedStyle(() => ({ width: `${l.value}%` }));
  useEffect(() => { l.value = withSpring(Math.max(3, p.pct), { damping: 20, stiffness: 50 }); }, [p.pct]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View style={[{ borderRadius: 26, borderCurve: "continuous", overflow: "hidden", padding: 20 }, ombre]}><Nuit id="palier" />
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}><View style={{ flex: 1 }}><T s={13} w={600} c={C.pale}>{p.termine ? "Tous les paliers atteints" : `Palier ${p.rang}`}</T><T s={22} w={700} c="#fff" style={{ marginTop: 2 }}>{eur(p.cible.seuil)} par mois</T></View><Compte v={p.pct} f={(n) => `${Math.round(n)} %`} s={30} w={700} c="#fff" /></View>
      <View style={{ height: 12, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.16)", marginTop: 16, overflow: "hidden" }}><Animated.View style={[{ height: 12, borderRadius: 12, backgroundColor: "#fff" }, st]} /></View>
      <T s={14} c="rgba(255,255,255,0.86)" style={{ marginTop: 12, lineHeight: 20 }}>{p.termine ? "Bravo." : `Vous êtes à ${eur(mrr)}. Encore ${eur(p.reste)} de contrats. Ensuite : ${p.cible.action.charAt(0).toLowerCase()}${p.cible.action.slice(1)}`}</T>
    </View>
  );
}
