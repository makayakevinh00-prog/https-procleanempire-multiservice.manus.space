import { File } from "expo-file-system";
import { Platform } from "react-native";

/**
 * Une image du téléphone, prête à être envoyée au site dans un formulaire.
 * L'envoi natif (expo/fetch) refuse l'ancien format { uri } : il lit le contenu du fichier par « bytes() ».
 */
export function piece(f: { uri: string; type?: string; name?: string }, nom?: string): any {
  return { uri: f.uri, type: f.type ?? "image/jpeg", name: nom ?? f.name ?? "image.jpg", bytes: () => new File(f.uri).bytes() };
}
/** La même, pour le film : dans l'aperçu sur navigateur (vérifications), l'image est un vrai fichier du navigateur. */
export const pieceFilm = async (f: { uri: string; type?: string; name?: string }) => (Platform.OS === "web" ? (await fetch(f.uri)).blob() : piece(f));
