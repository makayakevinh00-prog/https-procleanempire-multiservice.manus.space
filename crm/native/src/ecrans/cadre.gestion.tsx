import { useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { createElement, useEffect, useState } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BarreCtx, composant, DefileCtx, surLaLigne } from "../pont/dom";
import { va } from "../pont/ecran";
import { createClient, pannes } from "../pont/gestion/supabase";
import { oubliePhotos } from "../pont/photo.gestion";
import type { Cadre } from "./cadre";
type Droits = { kind: "owner" } | { kind: "team"; perms: Record<string, string> } | { kind: "accountant" } | { kind: "none" };
/* eslint-disable @typescript-eslint/no-require-imports */
const { getAccess } = require("site/lib/auth") as { getAccess: () => Promise<Droits> };
const { homeFor, pathAllowed } = require("site/lib/team") as { homeFor: (p: Record<string, string>) => string; pathAllowed: (p: Record<string, string>, path: string) => boolean };
const { menuCountsFrom } = require("site/lib/actions") as { menuCountsFrom: (a: unknown) => Record<string, number> };
const { loadActionsCached } = require("site/lib/actions-request") as { loadActionsCached: () => Promise<unknown> };
const Menu = composant(require("site/components/crm/nav").Sidebar), Onglets = composant(require("site/components/crm/section-tabs").SectionTabs), Message = composant(require("site/components/crm/flash").Flash);

const { Badge, ReservedBadge, StatusBadge } = require("site/components/ui/badge"), { Button } = require("site/components/ui/button");
surLaLigne([require("site/components/ui/animated-value").AnimatedValue], "texte");
surLaLigne([Badge, ReservedBadge, StatusBadge, Button, require("site/components/ui/avatar").Avatar, require("site/components/crm/mission").StageBadge, require("site/components/crm/activity-ui").ActivityChip, require("site/components/crm/client-name").ClientName, require("site/components/crm/prepared-mails").MailBadge], "ligne");

/** Qui est connecté, relu au plus une fois par minute. La base refuse de toute façon ce qui n'est pas permis. */
let qui: { a: Droits; le: number } | null = null;
let compte: { n: Record<string, number>; le: number } = { n: {}, le: 0 };
const ecoute = new Set<() => void>();
const oublie = () => { oubliePhotos(); qui = null; compte = { n: {}, le: 0 }; };

/** Même contrôle que le site à l'entrée de chaque page (src/middleware.ts). Rend l'adresse où aller, ou rien si la page est permise. */
async function garde(path: string): Promise<string | null> {
  const { data } = await createClient().auth.getSession();
  if (!data.session) { oublie(); return path === "/" ? "/login" : `/login?next=${encodeURIComponent(path)}`; }
  if (!qui || Date.now() - qui.le > 60_000) {
    const avant = pannes.n, a = await getAccess();
    if (a.kind === "none" && pannes.n > avant) return null; // réseau coupé : l'écran le dira
    qui = { a, le: Date.now() };
  }
  const a = qui.a;
  if (a.kind === "owner") return null;
  if (a.kind === "team") return pathAllowed(a.perms, path) ? null : path === "/" ? homeFor(a.perms) : "/bienvenue";
  await createClient().auth.signOut({ scope: "local" }); oublie();
  return "/login?error=" + encodeURIComponent("Ce compte n'a pas accès à la gestion.");
}
async function sortir() { await createClient().auth.signOut({ scope: "local" }).catch(() => undefined); oublie(); va("/login", true); }

const droits = () => (qui?.a.kind === "team" ? qui.a.perms : null);
/** Pastilles du menu : calculées par le même code que le site, sans faire attendre l'écran. */
function usePastilles(path: string) {
  const [, setN] = useState(0);
  useEffect(() => { const f = () => setN((x) => x + 1); ecoute.add(f); return () => { ecoute.delete(f); }; }, []);
  useEffect(() => {
    void (async () => {
      await garde(path);
      if (qui?.a.kind !== "owner" || Date.now() - compte.le < 60_000) return;
      compte = { ...compte, le: Date.now() };
      const x = menuCountsFrom(await loadActionsCached());
      const { count } = await createClient().from("team_messages").select("id", { count: "exact", head: true }).eq("from_owner", false).is("read_at", null);
      compte = { n: count ? { ...x, "/messages": count } : x, le: Date.now() }; ecoute.forEach((f) => f());
    })().catch(() => undefined);
  }, [path]);
  return compte.n;
}
/** Barre du haut, barre du bas et menu : ceux du CRM sur téléphone. */
function Haut({ path }: { path: string }) {
  const safe = useSafeAreaInsets(), n = usePastilles(path), visible = useIsFocused();
  return (
    <>
      {visible && <StatusBar style="light" />}
      <View style={{ height: safe.top, backgroundColor: "#14213d" }} />
      <BarreCtx.Provider value={true}><DefileCtx.Provider value={null}>{createElement(Menu, { signOut: sortir, counts: n, perms: droits() })}</DefileCtx.Provider></BarreCtx.Provider>
    </>
  );
}
function Entete({ path }: { path: string }) { const n = usePastilles(path); return <>{createElement(Message)}{createElement(Onglets, { counts: n, perms: droits() })}</>; }
const cadre: Cadre = { garde, lectures: () => pannes.n, Haut, Entete };
export default cadre;
