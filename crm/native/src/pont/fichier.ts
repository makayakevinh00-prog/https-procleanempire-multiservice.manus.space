import { File } from "expo-file-system";
import { Platform } from "react-native";

/** Un fichier choisi sur le téléphone (photo, PDF) devient du texte transportable ; toute autre valeur passe telle quelle. */
export async function enTexte(v: any): Promise<unknown> {
  if (!v || typeof v !== "object" || !(v.uri || typeof v.arrayBuffer === "function")) return v;
  const base64 = v.base64 ?? (Platform.OS === "web" ? await duNavigateur(v.uri ? await (await fetch(v.uri)).blob() : v) : await new File(v.uri).base64());
  return { __fichier: { type: v.type || "image/jpeg", name: v.name ?? "image.jpg", base64 } };
}
const duNavigateur = (b: Blob) => new Promise<string>((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] ?? ""); r.onerror = () => ko(new Error("Fichier illisible")); r.readAsDataURL(b); });
/** Choisir un document (PDF ou image) dans Fichiers. Rien si la personne annule. */
export async function choisirDocument(types: string[]): Promise<{ uri: string; type: string; name: string } | null> {
  const r = await File.pickFileAsync({ mimeTypes: types }), f = r.canceled ? null : r.result;
  return f ? { uri: f.uri, type: f.type || (/\.pdf$/i.test(f.name) ? "application/pdf" : "image/jpeg"), name: f.name } : null;
}
