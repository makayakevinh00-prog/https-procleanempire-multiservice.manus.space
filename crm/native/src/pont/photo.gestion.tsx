import { useEffect, useState } from "react";
import { Image, Modal, Pressable, View } from "react-native";
import { createClient } from "./gestion/supabase";

/** Une photo de mission : jamais d'adresse publique. La base vérifie les droits du compte connecté, comme la page du site. */
const PHOTO = /^\/api\/(missions\/photo|nettoyeurs\/photo|conciergerie\/reference)\/([0-9a-f-]{36})$/;
const TABLE: Record<string, string> = { "missions/photo": "mission_photos", "nettoyeurs/photo": "cleaning_job_photos", "conciergerie/reference": "listing_ref_photos" };
export const estPhoto = (src: string) => PHOTO.test(src);
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
/** La base rend l'image en hexadécimal (« \\x… ») ; l'écran la veut en base64. */
export function base64(hex: string) {
  const h = hex.startsWith("\\x") ? hex.slice(2) : hex, out: string[] = [];
  for (let i = 0; i < h.length; i += 6) {
    const m = h.slice(i, i + 6), n = m.length / 2, v = parseInt(m.padEnd(6, "0"), 16);
    out.push(B64[v >> 18]! + B64[(v >> 12) & 63]! + (n > 1 ? B64[(v >> 6) & 63]! : "=") + (n > 2 ? B64[v & 63]! : "="));
  }
  return out.join("");
}
/** Les dernières photos vues restent en mémoire, jamais sur le téléphone. */
const vues = new Map<string, string>();
async function lit(id: string, table: string) {
  const deja = vues.get(id); if (deja) return deja;
  const { data } = await createClient().from(table).select("data, content_type").eq("id", id).maybeSingle();
  if (!data || !/^image\/[a-z.+-]+$/.test(String(data.content_type))) return null;
  const uri = `data:${data.content_type};base64,${base64(String(data.data))}`;
  vues.set(id, uri); if (vues.size > 24) vues.delete(vues.keys().next().value!);
  return uri;
}
export const oubliePhotos = () => vues.clear();

export function Photo({ src, alt, style, fit }: { src: string; alt?: string; style?: any; fit?: any }) {
  const [, ou, id] = PHOTO.exec(src) as unknown as [string, string, string], [uri, setUri] = useState<string | null>(vues.get(id) ?? null), [grand, setGrand] = useState(false);
  useEffect(() => { let mort = false; void lit(id, TABLE[ou]!).then((u) => { if (!mort) setUri(u); }).catch(() => undefined); return () => { mort = true; }; }, [id, ou]);
  if (!uri) return <View accessibilityLabel={alt} style={[style, { backgroundColor: "#eef2f9" }]} />;
  return (
    <Pressable accessibilityRole="imagebutton" accessibilityLabel={alt} accessibilityHint="Voir en grand" onPress={() => setGrand(true)} style={[style, { overflow: "hidden" }]}>
      <Image source={{ uri }} resizeMode={fit ?? "cover"} style={{ width: "100%", height: "100%" }} />
      <Modal visible={grand} transparent animationType="fade" onRequestClose={() => setGrand(false)}>
        <Pressable accessibilityRole="button" accessibilityLabel="Fermer la photo" onPress={() => setGrand(false)} style={{ flex: 1, backgroundColor: "rgba(5,10,24,0.96)" }}><Image source={{ uri }} resizeMode="contain" style={{ flex: 1 }} /></Pressable>
      </Modal>
    </Pressable>
  );
}
