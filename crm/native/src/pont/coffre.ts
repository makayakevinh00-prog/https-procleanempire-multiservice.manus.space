import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

/**
 * Mémoire de l'appareil. Les clés d'accès (lien personnel, espaces) vont dans le trousseau de l'iPhone, chiffré ;
 * les petites préférences vont dans le stockage simple de l'application.
 */
const SECRET = new Set(["pc_cleaner_link", "pc_spaces", "pc_login_email", "cleaner_welcome"]), secret = (k: string) => process.env.EXPO_PUBLIC_ESSAI !== "visite" && (SECRET.has(k) || k.startsWith("pce_gestion")); // visite d'essai : un iPhone simulé n'a pas toujours de trousseau
const web = Platform.OS === "web";
const nom = (k: string) => k.replace(/[^\w.-]/g, "_");
const simple = (): Storage | null => (web ? (globalThis as any).__ls ?? null : (globalThis as any).__simple ?? null);

export const coffre = {
  getItem(k: string): string | null { try { return secret(k) && !web ? SecureStore.getItem(nom(k)) : simple()?.getItem(k) ?? null; } catch { return null; } },
  setItem(k: string, v: string) { try { if (secret(k) && !web) SecureStore.setItem(nom(k), String(v)); else simple()?.setItem(k, String(v)); } catch { /* ignoré */ } },
  removeItem(k: string) { try { if (secret(k) && !web) void SecureStore.deleteItemAsync(nom(k)); else simple()?.removeItem(k); } catch { /* ignoré */ } }
};
/** Ce que le site garde en cookies. « pce_mission_ok » arrive par document.cookie. */
export const jar = {
  get: (k: string) => { const v = coffre.getItem(k); return v ? { name: k, value: v } : undefined; },
  set: (k: string, v: string | null | undefined) => (v ? coffre.setItem(k, v) : coffre.removeItem(k))
};
