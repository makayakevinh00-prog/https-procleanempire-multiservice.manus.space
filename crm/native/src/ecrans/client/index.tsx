import { StatusBar } from "expo-status-bar";
import { useEffect, type ReactNode } from "react";
import { View } from "react-native";
import { Avis } from "../../natif/barre";
import { BarreClient } from "../../natif/barre-client";
import { coffre } from "../../pont/coffre";
import { Accueil } from "./accueil";
import { demo } from "./demo";
import { lit, type Espace, type Vue } from "./donnees";
import { EquipeVue } from "./equipe";
import { Logements } from "./logements";
import { Marque } from "./marque";
import { Menages } from "./menages";

const ESSAI = process.env.EXPO_PUBLIC_ESSAI === "1";
const ECRANS: Record<Vue, (p: { e: Espace; query: Record<string, string> }) => ReactNode> = { tableau: Accueil, menages: Menages, logements: Logements, equipe: EquipeVue, marque: Marque };
const vuesDe = (k: Espace["profil"]["kind"]) => ["tableau", "menages", "logements", "equipe", "calendriers", "factures", "linge", "nettoyeurs", ...(k === "conciergerie" ? ["proprietaires", "marque", "api"] : [])];

/** L'espace des propriétaires et conciergeries, dessiné pour l'iPhone. Rend null quand la page du site doit prendre le relais (voir donnees.ts). */
export default async function EspaceClient({ params, searchParams }: { params: Record<string, string>; searchParams: Record<string, string> }) {
  const vue = (searchParams.v && searchParams.v in ECRANS ? searchParams.v : "tableau") as Vue, e = ESSAI ? demo(params.token!) : await lit(params.token!, vue);
  return e ? <Cadre e={e} vue={vue} query={searchParams} /> : null;
}
function Cadre({ e, vue, query }: { e: Espace; vue: Vue; query: Record<string, string> }) {
  const Ecran = ECRANS[vue];
  // Ce téléphone rouvrira cet espace la prochaine fois, comme sur le site.
  useEffect(() => { if (!ESSAI) coffre.setItem("pc_cleaner_link", `/partenaire/${e.token}`); }, [e.token]);
  return <View style={{ flex: 1 }}><StatusBar style="light" /><Ecran key={vue} e={e} query={query} /><Avis query={query} /><BarreClient token={e.token} vues={vuesDe(e.profil.kind)} vue={vue} /></View>;
}
