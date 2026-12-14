import { Ionicons } from "@expo/vector-icons";
import { Redirect, Tabs } from "expo-router";
import { ColorValue } from "react-native";
import { useEffect, useState } from "react";
import { useSession } from "../../lib/session";
import { colors } from "../../lib/theme";

export default function TabsLayout() {
  const { ready, token, api } = useSession();
  const [open, setOpen] = useState(0);
  useEffect(() => {
    if (!api) return;
    let alive = true;
    const load = () => api.openJobs().then((j) => alive && setOpen(j.length)).catch(() => undefined);
    void load();
    const t = setInterval(load, 60_000);
    return () => { alive = false; clearInterval(t); };
  }, [api]);
  if (ready && !token) return <Redirect href="/connexion" />;
  const icon = (name: keyof typeof Ionicons.glyphMap) => ({ color, size }: { color: ColorValue; size: number }) => <Ionicons name={name} color={color as string} size={size} />;
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: colors.blue, tabBarInactiveTintColor: colors.mute, headerStyle: { backgroundColor: colors.bg }, headerTitleStyle: { fontWeight: "800", color: colors.navy }, headerShadowVisible: false }}>
      <Tabs.Screen name="missions" options={{ title: "Mes ménages", tabBarIcon: icon("calendar") }} />
      <Tabs.Screen name="disponibles" options={{ title: "Disponibles", tabBarIcon: icon("flash"), tabBarBadge: open > 0 ? open : undefined }} />
      <Tabs.Screen name="gains" options={{ title: "Gains", tabBarIcon: icon("wallet") }} />
      <Tabs.Screen name="profil" options={{ title: "Profil", tabBarIcon: icon("person-circle") }} />
    </Tabs>
  );
}
