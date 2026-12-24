import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useSession } from "./session";

/** État « en ligne » partagé par tous les onglets : un seul bouton, en haut de l'application. */
type OnlineState = { online: boolean | null; error: string | null; set: (v: boolean) => Promise<void>; reload: () => Promise<void> };
const Ctx = createContext<OnlineState>({ online: null, error: null, set: async () => undefined, reload: async () => undefined });

export function OnlineProvider({ children }: { children: ReactNode }) {
  const { api } = useSession();
  const [online, setOnline] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  const reload = useCallback(async () => {
    if (!api) return;
    try { setOnline((await api.overview()).online); setError(null); } catch (e) { setError((e as Error).message); }
  }, [api]);
  useEffect(() => { void reload(); }, [reload]);

  const set = useCallback(async (v: boolean) => {
    if (!api) return;
    setOnline(v);
    try { await api.setOnline(v); setError(null); setVersion((n) => n + 1); } catch (e) { setOnline(!v); setError((e as Error).message); }
  }, [api]);

  const value = useMemo(() => ({ online, error, set, reload, version }), [online, error, set, reload, version]);
  return <Ctx.Provider value={value as OnlineState}>{children}</Ctx.Provider>;
}

export const useOnline = () => useContext(Ctx) as OnlineState & { version?: number };
