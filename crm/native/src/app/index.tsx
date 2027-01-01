import { Redirect } from "expo-router";
import { coffre } from "../pont/coffre";

/** Ouverture : le dernier espace utilisé sur ce téléphone (nettoyeur, conciergerie ou propriétaire) ; sinon la connexion, la même pour tous. */
export default function Entree() {
  const v = coffre.getItem("pc_cleaner_link") ?? "";
  return <Redirect href={(/^\/(nettoyeur|partenaire)\/[0-9a-f]{64}$/.test(v) ? v : "/connexion") as any} />;
}
