import { useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { createElement, useEffect, useState } from "react";
import { composant, surLaLigne } from "../pont/dom";
import { va } from "../pont/ecran";
import { enDemo } from "../pont/gestion/base";
import { createClient, pannes } from "../pont/gestion/supabase";
import { oubliePhotos } from "../pont/photo.gestion";
import { Avis, Barre, Dessus, type Rubrique } from "../natif/barre";
import { Entre } from "../natif/kit";
import type { Cadre } from "./cadre";
type Droits = { kind: "owner" } | { kind: "team"; perms: Record<string, string> } | { kind: "accountant" } | { kind: "none" };
/* eslint-disable @typescript-eslint/no-require-imports */
const { getAccess } = require("site/lib/auth") as { getAccess: () => Promise<Droits> };
const { homeFor, pathAllowed } = require("site/lib/team") as { homeFor: (p: Record<string, string>) => string; pathAllowed: (p: Record<string, string>, path: string) => boolean };
const { menuCountsFrom } = require("site/lib/actions") as { menuCountsFrom: (a: unknown) => Record<string, number> };
const { loadActionsCached } = require("site/lib/actions-request") as { loadActionsCached: () => Promise<unknown> };
const { PROFILE_LINKS, SECTIONS_NAV, sectionOfPath } = require("site/lib/nav-sections") as { PROFILE_LINKS: { href: string; label: string }[]; SECTIONS_NAV: Rubrique[]; sectionOfPath: (p: string) => Rubrique | null | undefined };
const Onglets = composant(require("site/components/crm/section-tabs").SectionTabs), Message = composant(require("site/components/crm/flash").Flash);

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
  if (process.env.EXPO_PUBLIC_ESSAI === "1") return null; // iPhone simulé : aucun compte, chiffres inventés, aucune donnée lue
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
/** Rubriques ouvertes à la personne connectée : mêmes règles que le menu du site. */
function rubriques(): Rubrique[] {
  const p = droits(); if (!p) return SECTIONS_NAV;
  return [{ key: "espace", label: "Mon espace", tabs: [{ href: "/bienvenue", label: "Mon espace" }] }, ...SECTIONS_NAV.map((s) => ({ ...s, tabs: s.tabs.filter((t) => t.href !== "/" && pathAllowed(p, t.href)) })).filter((s) => s.tabs.length)];
}
const courante = (path: string) => sectionOfPath(path)?.key ?? (path.startsWith("/bienvenue") ? "espace" : null);
function Haut({ path, natif: nuit = false, query }: { path: string; natif?: boolean; query?: Record<string, string> }) {
  const n = usePastilles(path), visible = useIsFocused();
  return <>{visible && <StatusBar style={nuit ? "light" : "dark"} />}<Dessus sombre={nuit} titre={nuit ? "" : rubriques().find((r) => r.key === courante(path))?.label} aFaire={n["/actions"] ?? 0} demo={enDemo()} />{nuit && visible && <Avis query={query} />}</>;
}
function Bas({ path }: { path: string }) { const n = usePastilles(path); return <Barre rubriques={rubriques()} courante={courante(path)} compte={n} sortir={() => void sortir()} profil={droits() ? [] : PROFILE_LINKS} />; }
function Entete({ path }: { path: string }) { const n = usePastilles(path); return <>{createElement(Message)}{createElement(Onglets, { counts: n, perms: droits() })}</>; }
const cadre: Cadre = { garde, lectures: () => pannes.n, Haut, Bas, Entete, Scene: Entre };
export default cadre;
