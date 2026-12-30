import { useLocalSearchParams } from "expo-router";
import { Page } from "../ecrans/page";

/** Toutes les adresses du site : /nettoyeur/…, /connexion… */
export default function Chemin() {
  const { chemin, ...q } = useLocalSearchParams<Record<string, string | string[]>>();
  const query = Object.fromEntries(Object.entries(q).map(([k, v]) => [k, Array.isArray(v) ? v[0] ?? "" : String(v)]));
  return <Page path={"/" + [chemin ?? []].flat().join("/")} query={query} />;
}
