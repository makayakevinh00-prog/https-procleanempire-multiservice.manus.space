import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { Api } from "./api";

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldPlaySound: true, shouldSetBadge: true, shouldShowBanner: true, shouldShowList: true }),
});

const APNS_PREFIX = "https://api.push.apple.com/3/device/";

/** Demande l'autorisation, récupère le jeton Apple de ce téléphone et l'enregistre dans la même table que le site. */
export async function enablePush(api: Api): Promise<{ ok: boolean; reason?: string }> {
  if (Platform.OS !== "ios") return { ok: false, reason: "Notifications disponibles sur iPhone pour l'instant." };
  if (!Device.isDevice) return { ok: false, reason: "Les notifications ne fonctionnent pas dans le simulateur." };
  let perm = await Notifications.getPermissionsAsync();
  if (perm.status !== "granted") perm = await Notifications.requestPermissionsAsync();
  if (perm.status !== "granted") return { ok: false, reason: "Autorisez les notifications dans Réglages, ProClean Nettoyeur." };
  const token = await Notifications.getDevicePushTokenAsync();
  const hex = String(token.data).toLowerCase();
  if (!/^[0-9a-f]{64,200}$/.test(hex)) return { ok: false, reason: "Jeton de notification invalide." };
  await api.pushSubscribe(`${APNS_PREFIX}${hex}`);
  return { ok: true };
}
