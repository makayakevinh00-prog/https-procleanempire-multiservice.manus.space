import { Redirect, useLocalSearchParams } from "expo-router";
import { Page } from "../ecrans/page";
import { coffre } from "../pont/coffre";
import { GESTION } from "../pont/theme";

/** Ouverture : le dernier espace utilisé sur ce téléphone (nettoyeur, conciergerie ou propriétaire) ; sinon la connexion, la même pour tous. */
export default function Entree() {
  const q = useLocalSearchParams<Record<string, string | string[]>>();
  // PCE Gestion s'ouvre sur le tableau de bord (ou la connexion, si personne n'est connecté).
  if (GESTION) return <Page path="/" query={Object.fromEntries(Object.entries(q).map(([k, v]) => [k, Array.isArray(v) ? v[0] ?? "" : String(v)]))} />;
  const v = coffre.getItem("pc_cleaner_link") ?? "";
  return <Redirect href={(/^\/(nettoyeur|partenaire)\/[0-9a-f]{64}$/.test(v) ? v : "/connexion") as any} />;
}
