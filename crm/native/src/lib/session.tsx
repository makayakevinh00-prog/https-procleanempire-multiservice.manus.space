import * as SecureStore from "expo-secure-store";
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, Api } from "./api";

const KEY = "pc_cleaner_token";

/** Le lien personnel est une suite de 64 caractères hexadécimaux, seule ou à la fin de l'adresse collée. */
export const extractToken = (input: string): string | null => {
  const m = input.trim().toLowerCase().match(/[0-9a-f]{64}/);
  return m ? m[0] : null;
};

type Session = { ready: boolean; token: string | null; api: Api | null; signIn: (input: string) => Promise<boolean>; signOut: () => Promise<void> };
const Ctx = createContext<Session>({ ready: false, token: null, api: null, signIn: async () => false, signOut: async () => undefined });

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => {
    SecureStore.getItemAsync(KEY).then((t) => setToken(t)).catch(() => setToken(null)).finally(() => setReady(true));
  }, []);
  const signIn = useCallback(async (input: string) => {
    const t = extractToken(input);
    if (!t) return false;
    await SecureStore.setItemAsync(KEY, t);
    setToken(t);
    return true;
  }, []);
  const signOut = useCallback(async () => { await SecureStore.deleteItemAsync(KEY).catch(() => undefined); setToken(null); }, []);
  const value = useMemo(() => ({ ready, token, api: token ? api(token) : null, signIn, signOut }), [ready, token, signIn, signOut]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useSession = () => useContext(Ctx);
