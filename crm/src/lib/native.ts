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
