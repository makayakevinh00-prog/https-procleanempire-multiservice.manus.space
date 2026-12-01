import "server-only";
import { createPrivateKey, sign } from "node:crypto";
import { connect } from "node:http2";
import { apnsTokenOf } from "@/lib/native-push";

/**
 * Envoi des notifications à l'application iPhone (service d'Apple).
 * Réglages attendus : APNS_KEY (contenu du fichier .p8), APNS_KEY_ID, APNS_TEAM_ID,
 * et au besoin APNS_BUNDLE_ID et APNS_ENV=sandbox pour une version de test.
 */
const BUNDLE = () => process.env.APNS_BUNDLE_ID ?? "com.procleanempire.nettoyeur";
const HOST = () => (process.env.APNS_ENV === "sandbox" ? "https://api.sandbox.push.apple.com" : "https://api.push.apple.com");

export const apnsConfigured = () => !!(process.env.APNS_KEY && process.env.APNS_KEY_ID && process.env.APNS_TEAM_ID);

const b64 = (v: string | Buffer) => Buffer.from(v).toString("base64url");
let cached: { jwt: string; at: number } | null = null;

/** Jeton d'accès signé, réutilisé 45 minutes (Apple demande de ne pas en créer à chaque envoi). */
function providerToken(): string {
  const now = Math.floor(Date.now() / 1000);
  if (cached && now - cached.at < 45 * 60) return cached.jwt;
  const head = b64(JSON.stringify({ alg: "ES256", kid: process.env.APNS_KEY_ID })), body = b64(JSON.stringify({ iss: process.env.APNS_TEAM_ID, iat: now }));
  const key = createPrivateKey((process.env.APNS_KEY ?? "").replace(/\\n/g, "\n"));
  const sig = sign("sha256", Buffer.from(`${head}.${body}`), { key, dsaEncoding: "ieee-p1363" });
  cached = { jwt: `${head}.${body}.${b64(sig)}`, at: now };
  return cached.jwt;
}

/** `gone` : le téléphone n'est plus abonné (application supprimée), l'abonnement est à retirer. */
export async function sendApns(endpoint: string, n: { title: string; body: string; url: string; tag: string }): Promise<{ ok: boolean; gone: boolean }> {
  if (!apnsConfigured()) return { ok: false, gone: false };
  let jwt: string;
  try { jwt = providerToken(); } catch { return { ok: false, gone: false }; }
  return new Promise((resolve) => {
    let settled = false;
    const client = connect(HOST());
    const end = (r: { ok: boolean; gone: boolean }) => { if (settled) return; settled = true; clearTimeout(timer); try { client.close(); } catch { /* ignoré */ } resolve(r); };
    const timer = setTimeout(() => end({ ok: false, gone: false }), 8000);
    client.on("error", () => end({ ok: false, gone: false }));
    const req = client.request({
      ":method": "POST", ":path": `/3/device/${apnsTokenOf(endpoint)}`,
      authorization: `bearer ${jwt}`, "apns-topic": BUNDLE(), "apns-push-type": "alert", "apns-priority": "10",
      "apns-expiration": String(Math.floor(Date.now() / 1000) + 600), "apns-collapse-id": n.tag.slice(0, 64),
    });
    let status = 0, text = "";
    req.on("response", (h) => { status = Number(h[":status"] ?? 0); });
    req.on("data", (c: Buffer) => { text += c.toString(); });
    req.on("end", () => end({ ok: status === 200, gone: status === 410 || (status === 400 && /BadDeviceToken|DeviceTokenNotForTopic/.test(text)) }));
    req.on("error", () => end({ ok: false, gone: false }));
    req.end(JSON.stringify({ aps: { alert: { title: n.title, body: n.body }, sound: "default" }, url: n.url }));
  });
}
