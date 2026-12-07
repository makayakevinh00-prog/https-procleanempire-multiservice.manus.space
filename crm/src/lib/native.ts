"use client";

import { apnsEndpoint, isApnsToken } from "@/lib/native-push";

/**
 * Pont vers l'application installée (Capacitor). Dans un navigateur, tout renvoie « non disponible »
 * et le site garde son fonctionnement habituel.
 */
type Listener = { remove?: () => Promise<void> | void };
type PermissionState = { receive?: string; location?: string; coarseLocation?: string };
type Plugin = {
  checkPermissions?: () => Promise<PermissionState>;
  requestPermissions?: () => Promise<PermissionState>;
  register?: () => Promise<void>;
  addListener?: (event: string, cb: (data: { value?: string }) => void) => Promise<Listener> | Listener;
  getPhoto?: (o: Record<string, unknown>) => Promise<{ base64String?: string }>;
};
type Bridge = { isNativePlatform?: () => boolean; getPlatform?: () => string; Plugins?: Record<string, Plugin | undefined> };

const bridge = (): Bridge | null => (typeof window === "undefined" ? null : ((window as unknown as { Capacitor?: Bridge }).Capacitor ?? null));

/** Vrai dans l'application installée depuis l'App Store ou Google Play. */
export const isNativeApp = () => { try { return bridge()?.isNativePlatform?.() === true; } catch { return false; } };

export const nativePlatform = (): "ios" | "android" | null => {
  if (!isNativeApp()) return null;
  const p = bridge()?.getPlatform?.();
  return p === "ios" || p === "android" ? p : null;
};

/** Demande l'autorisation de position par la fenêtre du téléphone (sans effet dans un navigateur). */
export async function requestNativeLocation(): Promise<boolean> {
  const geo = bridge()?.Plugins?.Geolocation;
  if (!isNativeApp() || !geo?.requestPermissions) return false;
  try {
    const now = await geo.checkPermissions?.();
    if (now?.location === "granted" || now?.coarseLocation === "granted") return true;
    const asked = await geo.requestPermissions();
    return asked.location === "granted" || asked.coarseLocation === "granted";
  } catch { return false; }
}

/**
 * Notifications du téléphone (iPhone) : demande l'autorisation, récupère le jeton de l'appareil
 * et renvoie l'adresse d'abonnement à enregistrer. `null` si refusé, indisponible ou sans réponse.
 */
export async function nativePushEndpoint(timeoutMs = 12_000): Promise<string | null> {
  const push = bridge()?.Plugins?.PushNotifications;
  if (nativePlatform() !== "ios" || !push?.register || !push.addListener) return null;
  try {
    let perm = await push.checkPermissions?.();
    if (perm?.receive !== "granted") perm = await push.requestPermissions?.();
    if (perm?.receive !== "granted") return null;
    return await new Promise<string | null>((resolve) => {
      const handles: (Promise<Listener> | Listener)[] = [];
      let done = false;
      const finish = (v: string | null) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        for (const h of handles) void Promise.resolve(h).then((l) => l.remove?.()).catch(() => undefined);
        resolve(v);
      };
      const timer = setTimeout(() => finish(null), timeoutMs);
      handles.push(push.addListener!("registration", (t) => finish(t.value && isApnsToken(t.value) ? apnsEndpoint(t.value) : null)));
      handles.push(push.addListener!("registrationError", () => finish(null)));
      void push.register!().catch(() => finish(null));
    });
  } catch { return null; }
}

/** Le sélecteur de photo natif est-il disponible (application installée avec le plugin Caméra) ? */
export const hasNativePhoto = () => isNativeApp() && !!bridge()?.Plugins?.Camera?.getPhoto;

/**
 * Photo prise ou choisie avec le sélecteur natif de l'iPhone (plugin Caméra) : le téléphone propose « Prendre une photo » ou « Choisir dans mes photos ».
 * Renvoie l'image en JPEG (base64) ou `null` si l'utilisateur annule, si l'accès est refusé ou hors application (le site garde alors son sélecteur habituel).
 */
export async function pickNativePhoto(): Promise<File | null> {
  const cam = bridge()?.Plugins?.Camera;
  if (!isNativeApp() || !cam?.getPhoto) return null;
  try {
    const r = await cam.getPhoto({
      quality: 85, width: 1280, resultType: "base64", source: "PROMPT", correctOrientation: true, allowEditing: false, saveToGallery: false,
      promptLabelHeader: "Photo de profil", promptLabelPhoto: "Choisir dans mes photos", promptLabelPicture: "Prendre une photo", promptLabelCancel: "Annuler",
    });
    if (!r.base64String) return null;
    const bin = atob(r.base64String), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new File([bytes], "profil.jpg", { type: "image/jpeg" });
  } catch { return null; }
}
