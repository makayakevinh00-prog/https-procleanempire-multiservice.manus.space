import { Redirect } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Text, TextInput, View } from "react-native";
import { Button, ErrorBox } from "../components/ui";
import { useAuth } from "../lib/auth";
import { colors } from "../lib/theme";

export default function Connexion() {
  const { session, signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (session) return <Redirect href="/(tabs)/aujourdhui" />;
  const go = async () => { setBusy(true); setErr(await signIn(email, pw)); setBusy(false); };
  const input = { height: 52, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: "#fff", paddingHorizontal: 14, fontSize: 16, color: colors.text } as const;
  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, justifyContent: "center", padding: 24, gap: 12 }}>
      <Text style={{ fontSize: 28, fontWeight: "900", color: colors.navy }}>ProClean Direction</Text>
      <Text style={{ color: colors.mute, marginBottom: 8 }}>Connexion avec votre compte du CRM.</Text>
      <ErrorBox text={err} />
      <View style={{ gap: 10 }}>
        <TextInput style={input} placeholder="E-mail" autoCapitalize="none" keyboardType="email-address" autoComplete="username" value={email} onChangeText={setEmail} />
        <TextInput style={input} placeholder="Mot de passe" secureTextEntry autoComplete="current-password" value={pw} onChangeText={setPw} onSubmitEditing={() => void go()} />
      </View>
      <Button label="Se connecter" onPress={() => void go()} busy={busy} disabled={!email || !pw} />
    </KeyboardAvoidingView>
  );
}
