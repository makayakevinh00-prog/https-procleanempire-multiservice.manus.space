import * as WebBrowser from "expo-web-browser";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, Text } from "react-native";
import { Button, Card, ErrorBox } from "../components/ui";
import { Identity } from "../lib/api";
import { useSession } from "../lib/session";
import { colors } from "../lib/theme";

const SITE = process.env.EXPO_PUBLIC_SITE_URL ?? "https://proclean-crm.vercel.app";

/** La vérification (pièce + selfie) est faite par Stripe depuis la page du site : le serveur du site crée la session, l'application l'ouvre dans une fenêtre intégrée. ProClean ne garde que le résultat. */
export default function Identite() {
  const { api, token } = useSession();
  const [id, setId] = useState<Identity | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => { if (api) try { setId(await api.identity()); setError(null); } catch (e) { setError((e as Error).message); } }, [api]);
  useEffect(() => { void load(); }, [load]);
  const open = async () => { if (!token) return; await WebBrowser.openBrowserAsync(`${SITE}/nettoyeur/${token}/identite`); await load(); };
  if (!id) return error ? <ScrollView contentContainerStyle={{ padding: 16 }}><ErrorBox text={error} /></ScrollView> : <ActivityIndicator style={{ marginTop: 40 }} color={colors.blue} />;
  const done = id.status === "verifie" || id.status === "non_requis";
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <ErrorBox text={error} />
      {done ? (
        <Card style={{ backgroundColor: colors.okBg }}><Text style={{ fontWeight: "900", color: colors.ok, fontSize: 17 }}>Identité vérifiée</Text><Text style={{ color: colors.ok }}>Vous pouvez accepter des ménages.</Text></Card>
      ) : (
        <>
          {id.status === "echec" && <ErrorBox text="La dernière vérification n'a pas abouti. Recommencez avec une pièce lisible et un bon éclairage." />}
          {id.status === "en_cours" && <Card style={{ backgroundColor: colors.warnBg }}><Text style={{ color: colors.warn, fontWeight: "700" }}>Vérification en cours de traitement. Rouvrez-la dans quelques minutes pour mettre à jour le statut.</Text></Card>}
          <Card><Text style={{ color: colors.text, lineHeight: 21 }}>Pour la sécurité de nos clients, nous vérifions l'identité de chaque nettoyeur : une photo de votre pièce d'identité (carte, passeport ou permis) puis un selfie, environ 2 minutes. La vérification est faite par Stripe : ProClean ne conserve ni votre pièce ni votre photo, seulement le résultat.</Text></Card>
          <Button label={id.status === "en_cours" ? "Rouvrir la vérification" : "Commencer la vérification"} onPress={() => void open()} />
          <Button label="Actualiser le statut" kind="ghost" onPress={() => void load()} />
        </>
      )}
    </ScrollView>
  );
}
