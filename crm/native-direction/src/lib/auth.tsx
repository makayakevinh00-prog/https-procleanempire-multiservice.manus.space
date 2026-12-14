import { Session } from "@supabase/supabase-js";
import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { supabase } from "./supabase";

type Ctx = { ready: boolean; session: Session | null; signIn: (email: string, password: string) => Promise<string | null>; signOut: () => Promise<void> };
const C = createContext<Ctx>({ ready: false, session: null, signIn: async () => null, signOut: async () => undefined });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session)).finally(() => setReady(true));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  const value = useMemo<Ctx>(() => ({
    ready, session,
    signIn: async (email, password) => { const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password }); return error ? "Identifiants invalides." : null; },
    signOut: async () => { await supabase.auth.signOut(); },
  }), [ready, session]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
export const useAuth = () => useContext(C);
