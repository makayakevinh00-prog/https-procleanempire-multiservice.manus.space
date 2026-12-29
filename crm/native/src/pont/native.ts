import * as Location from "expo-location";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import { Platform } from "react-native";

export const isNativeApp = () => true;
const PREFIXE = "https://api.push.apple.com/3/device/";
/** Autorisation, puis jeton Apple de ce téléphone : la même adresse que celle enregistrée par le site. */
export async function nativePushEndpoint(): Promise<string | null> {
  if (Platform.OS !== "ios" || !Device.isDevice) return null;
  try {
    let p = await Notifications.getPermissionsAsync();
    if (p.status !== "granted") p = await Notifications.requestPermissionsAsync();
    if (p.status !== "granted") return null;
    const hex = String((await Notifications.getDevicePushTokenAsync()).data).toLowerCase();
    return /^[0-9a-f]{64,200}$/.test(hex) ? PREFIXE + hex : null;
  } catch { return null; }
}
export const requestNativeLocation = async () => { try { return (await Location.requestForegroundPermissionsAsync()).granted; } catch { return false; } };
