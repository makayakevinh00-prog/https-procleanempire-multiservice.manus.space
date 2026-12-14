import { createClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";

/** Jeton de session gardé dans le trousseau sécurisé du téléphone (les valeurs longues sont coupées en morceaux : limite de SecureStore). */
const CHUNK = 1800;
const store = {
  getItem: async (k: string) => {
    const n = Number(await SecureStore.getItemAsync(`${k}.n`));
    if (!n) return null;
    const parts: string[] = [];
    for (let i = 0; i < n; i++) parts.push((await SecureStore.getItemAsync(`${k}.${i}`)) ?? "");
    return parts.join("");
  },
  setItem: async (k: string, v: string) => {
    const n = Math.ceil(v.length / CHUNK);
    for (let i = 0; i < n; i++) await SecureStore.setItemAsync(`${k}.${i}`, v.slice(i * CHUNK, (i + 1) * CHUNK));
    await SecureStore.setItemAsync(`${k}.n`, String(n));
  },
  removeItem: async (k: string) => {
    const n = Number(await SecureStore.getItemAsync(`${k}.n`)) || 0;
    for (let i = 0; i < n; i++) await SecureStore.deleteItemAsync(`${k}.${i}`);
    await SecureStore.deleteItemAsync(`${k}.n`);
  },
};

export const supabase = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL ?? "", process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "", {
  auth: { storage: store, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});
