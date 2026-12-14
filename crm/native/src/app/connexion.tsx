import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { requestLoginCode, verifyLoginCode } from "../lib/api";
import { useSession } from "../lib/session";
import { colors } from "../lib/theme";
import { Button, ErrorBox } from "../components/ui";

const SIGNUP_URL = "https://proclean-crm.vercel.app/nettoyeur/inscription";
const emailOk = (v: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim());
const input = {
  backgroundColor: "#fff",
  borderRadius: 14,
  borderWidth: 1,
  borderColor: colors.line,
  paddingHorizontal: 16,
  height: 54,
  fontSize: 17,
  color: colors.text,
} as const;

export default function Connexion() {
  const { signIn } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ e?: string; c?: string }>();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const autoTried = useRef(false);

  const finish = async (mail: string, typed: string) => {
    setBusy(true);
    setError(null);
    try {
      const token = await verifyLoginCode(mail.trim().toLowerCase(), typed);
      if (await signIn(token)) router.replace("/(tabs)/missions");
      else setError("Connexion impossible. Redemandez un code.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Connexion impossible.");
    } finally {
      setBusy(false);
    }
  };

  const sendCode = async () => {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      await requestLoginCode(email.trim().toLowerCase());
      setStep("code");
      setCode("");
      setInfo(
        "Si cette adresse correspond à un compte, un code vient de lui être envoyé. Pensez à regarder vos courriers indésirables.",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Envoi impossible.");
    } finally {
      setBusy(false);
    }
  };

  // Le bouton « Ouvrir l'application » de l'e-mail amène ici avec l'adresse et le code : on connecte directement.
  useEffect(() => {
    if (autoTried.current || !params.e || !params.c) return;
    autoTried.current = true;
    setEmail(String(params.e));
    setStep("code");
    setCode(String(params.c));
    void finish(String(params.e), String(params.c));
  }, [params.e, params.c]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={{ flex: 1, backgroundColor: colors.brand }}>
      <StatusBar style="light" />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ flexGrow: 1 }}
          bounces={false}
        >
          <View
            style={{
              paddingTop: insets.top + 36,
              paddingBottom: 44,
              alignItems: "center",
              gap: 14,
            }}
          >
            <Image
              source={require("../../assets/images/logo-blanc.png")}
              style={{ width: 70, height: 110 }}
              contentFit="contain"
            />
            <View style={{ alignItems: "center", gap: 4 }}>
              <Text
                style={{
                  color: "#fff",
                  fontSize: 30,
                  fontWeight: "900",
                  letterSpacing: 0.3,
                }}
              >
                ProClean Nettoyeur
              </Text>
              <Text style={{ color: "rgba(255,255,255,0.82)", fontSize: 15 }}>
                Vos ménages, vos missions, vos paiements.
              </Text>
            </View>
          </View>

          <View
            style={{
              flex: 1,
              backgroundColor: colors.bg,
              borderTopLeftRadius: 30,
              borderTopRightRadius: 30,
              padding: 24,
              paddingBottom: insets.bottom + 24,
              gap: 14,
            }}
          >
            {step === "email" ? (
              <>
                <Text
                  style={{
                    fontSize: 22,
                    fontWeight: "900",
                    color: colors.navy,
                  }}
                >
                  Connexion
                </Text>
                <Text style={{ fontSize: 15, color: colors.mute }}>
                  Entrez l'adresse e-mail de votre compte, nous vous envoyons un
                  code.
                </Text>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="vous@exemple.fr"
                  placeholderTextColor="#9AA6BD"
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  autoComplete="email"
                  textContentType="emailAddress"
                  returnKeyType="go"
                  onSubmitEditing={() => emailOk(email) && void sendCode()}
                  style={input}
                />
                <ErrorBox text={error} />
                <Button
                  label="Recevoir mon code"
                  onPress={() => void sendCode()}
                  busy={busy}
                  disabled={!emailOk(email)}
                />
              </>
            ) : (
              <>
                <Text
                  style={{
                    fontSize: 22,
                    fontWeight: "900",
                    color: colors.navy,
                  }}
                >
                  Entrez votre code
                </Text>
                <Text style={{ fontSize: 15, color: colors.mute }}>
                  {info ?? `Code envoyé à ${email}.`}
                </Text>
                <TextInput
                  value={code}
                  onChangeText={(t) => setCode(t.toUpperCase())}
                  placeholder="ABCD-EFGH"
                  placeholderTextColor="#C2CADA"
                  autoCapitalize="characters"
                  autoCorrect={false}
                  autoComplete="one-time-code"
                  textContentType="oneTimeCode"
                  maxLength={9}
                  returnKeyType="go"
                  onSubmitEditing={() =>
                    code.replace(/[^A-Za-z0-9]/g, "").length === 8 &&
                    void finish(email, code)
                  }
                  style={{
                    ...input,
                    height: 62,
                    fontSize: 26,
                    fontWeight: "800",
                    letterSpacing: 4,
                    textAlign: "center",
                  }}
                />
                <ErrorBox text={error} />
                <Button
                  label="Me connecter"
                  onPress={() => void finish(email, code)}
                  busy={busy}
                  disabled={code.replace(/[^A-Za-z0-9]/g, "").length !== 8}
                />
                <Button
                  label="Renvoyer un code"
                  kind="ghost"
                  onPress={() => void sendCode()}
                  busy={busy}
                />
                <Text
                  onPress={() => {
                    setStep("email");
                    setError(null);
                    setInfo(null);
                  }}
                  style={{
                    color: colors.mute,
                    textAlign: "center",
                    fontSize: 15,
                    paddingVertical: 6,
                  }}
                >
                  Changer d'adresse e-mail
                </Text>
              </>
            )}

            <View
              style={{
                height: 1,
                backgroundColor: colors.line,
                marginVertical: 8,
              }}
            />
            <Text
              style={{ color: colors.mute, textAlign: "center", fontSize: 15 }}
            >
              Pas encore de compte ?
            </Text>
            <Button
              label="Créer mon compte"
              kind="ghost"
              onPress={() => void Linking.openURL(SIGNUP_URL)}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
