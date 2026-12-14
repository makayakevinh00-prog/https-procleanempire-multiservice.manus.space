import { Ionicons } from "@expo/vector-icons";
import { Redirect, Tabs } from "expo-router";
import { ColorValue } from "react-native";
import { useAuth } from "../../lib/auth";
import { colors } from "../../lib/theme";

export default function TabsLayout() {
  const { ready, session } = useAuth();
  if (ready && !session) return <Redirect href="/connexion" />;
  const icon = (name: keyof typeof Ionicons.glyphMap) => ({ color, size }: { color: ColorValue; size: number }) => <Ionicons name={name} color={color as string} size={size} />;
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: colors.blue, tabBarInactiveTintColor: colors.mute, headerStyle: { backgroundColor: colors.bg }, headerTitleStyle: { fontWeight: "800", color: colors.navy }, headerShadowVisible: false }}>
      <Tabs.Screen name="aujourdhui" options={{ title: "Aujourd'hui", tabBarIcon: icon("sunny") }} />
      <Tabs.Screen name="planning" options={{ title: "Planning", tabBarIcon: icon("calendar") }} />
      <Tabs.Screen name="factures" options={{ title: "Factures", tabBarIcon: icon("receipt") }} />
      <Tabs.Screen name="clients" options={{ title: "Clients", tabBarIcon: icon("people") }} />
    </Tabs>
  );
}
