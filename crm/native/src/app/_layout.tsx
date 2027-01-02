import { Cinzel_600SemiBold } from "@expo-google-fonts/cinzel/600SemiBold";
import { Cinzel_700Bold } from "@expo-google-fonts/cinzel/700Bold";
import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { Inter_700Bold } from "@expo-google-fonts/inter/700Bold";
import { Inter_800ExtraBold } from "@expo-google-fonts/inter/800ExtraBold";
import { useFonts } from "expo-font";
import * as Notifications from "expo-notifications";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { coffre } from "../pont/coffre";
import { estOnglet, va } from "../pont/ecran";
import { installe } from "../pont/navigateur";
import { GESTION } from "../pont/theme";

installe();
void SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function Racine() {
  const [pret, erreur] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold, Cinzel_600SemiBold, Cinzel_700Bold });
  const ok = pret || !!erreur;
  useEffect(() => { if (ok) void SplashScreen.hideAsync().catch(() => undefined); }, [ok]);
  // Une notification touchée ouvre les demandes du compte de ce téléphone.
  useEffect(() => {
    if (Platform.OS === "web") return;
    const s = Notifications.addNotificationResponseReceivedListener(() => { const p = coffre.getItem("pc_cleaner_link"); if (p) va(p.startsWith("/nettoyeur/") ? `${p}/demandes` : p); });
    return () => s.remove();
  }, []);
  // iPhone simulé (jamais dans une vraie fabrication) : après la connexion, visite de l'espace client avec des données inventées.
  useEffect(() => {
    if (!ok || GESTION || process.env.EXPO_PUBLIC_ESSAI !== "1") return;
    // En boucle : sur un Mac chargé, une photo peut prendre une minute et manquer tout un écran. Chacun revient donc plusieurs fois.
    const ECRANS = ["tableau", "menages", "logements", "equipe"]; let i = 0, t: ReturnType<typeof setTimeout>;
    const suivant = () => { va(`/partenaire/${"e".repeat(64)}?v=${ECRANS[i++ % ECRANS.length]}`); t = setTimeout(suivant, 20_000); };
    t = setTimeout(suivant, 75_000);
    return () => clearTimeout(t);
  }, [ok]);
  // Visite complète du CRM avec le compte fictif de la base d'essai : demandée par un essai, jamais par une vraie fabrication.
  useEffect(() => {
    if (!ok || !GESTION || process.env.EXPO_PUBLIC_ESSAI !== "visite") return;
    void import("../pont/visiteur").then((v) => v.visiteTout(process.env.EXPO_PUBLIC_ESSAI_COMPTE ?? "", process.env.EXPO_PUBLIC_ESSAI_MOT ?? ""));
  }, [ok]);
  if (!ok) return null;
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "#ffffff" } }}>
        <Stack.Screen name="index" options={{ animation: "none" }} />
        <Stack.Screen name="[...chemin]" options={({ route }: { route: { params?: object } }) => ({ animation: estOnglet("/" + [(route.params as { chemin?: string[] | string } | undefined)?.chemin ?? []].flat().join("/")) ? "none" : "default" })} getId={({ params }: { params?: Record<string, unknown> }) => [params?.chemin ?? []].flat().join("/")} />
      </Stack>
    </SafeAreaProvider>
  );
}
