import { Redirect } from "expo-router";
import { coffre } from "../pont/coffre";

/** Ouverture : le compte de ce téléphone s'il est connu, sinon la page d'accueil de l'application, comme sur le site. */
export default function Entree() {
  const v = coffre.getItem("pc_cleaner_link") ?? "";
  return <Redirect href={(/^\/nettoyeur\/[0-9a-f]{64}$/.test(v) ? v : "/nettoyeur") as any} />;
}
