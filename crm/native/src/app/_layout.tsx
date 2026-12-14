import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SessionProvider } from "../lib/session";
import { colors } from "../lib/theme";

export default function RootLayout() {
  return (
    <SessionProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerTintColor: colors.navy, headerStyle: { backgroundColor: colors.bg }, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="connexion" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="formation/index" options={{ title: "Formation ProClean", headerBackTitle: "Retour" }} />
        <Stack.Screen name="formation/cours" options={{ title: "Le cours", headerBackTitle: "Retour" }} />
        <Stack.Screen name="formation/examen" options={{ title: "L'examen", headerBackTitle: "Retour" }} />
        <Stack.Screen name="identite" options={{ title: "Vérifier mon identité", headerBackTitle: "Retour" }} />
        <Stack.Screen name="mission/[id]" options={{ title: "Mon ménage", headerBackTitle: "Retour" }} />
      </Stack>
    </SessionProvider>
  );
}
