import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { agentClient, agentMessage, agentPrefs, isToken } from "@/lib/agent";
import { ownerLiveAction, partnerAddBlockAction, partnerAddCalendarAction, partnerAnalyzeAction, partnerApiKeyAction, partnerAttentionAction, partnerBrandAction, partnerCleanerPrefAction, partnerFeedAction, partnerInvoicesAction, partnerLinenAction, partnerRemoveBlockAction, partnerRemoveCalendarAction, partnerRoomsAction, partnerSaveListingAction } from "@/app/actions/nettoyeur";
import Link from "next/link";
import { JOB_STATUS, dayFr, eur, slot } from "@/lib/cleaner-ui";
import { PLATFORMS } from "@/lib/concierge/ical";
import { FIELD_CSS } from "@/components/agent/theme";
import { Gate } from "@/components/agent/gate";
import { Activation } from "@/components/partenaire/activation";
import { RefUpload } from "@/components/crm/ref-upload";
import { partnerLiveAction } from "@/app/actions/nettoyeur";
import { LiveTracking } from "@/components/live/live-map";
import { PartnerShell } from "@/components/partenaire/shell";
import { TeamView, type Team } from "@/components/partenaire/equipe";
import { LaundryView, type Laundry, type LaundryStep } from "@/components/partenaire/linge";
import { nearbyLaundries, type Laundromat } from "@/lib/laveries";
import { geocode } from "@/lib/zone";
import { OwnerSpace, OwnersView, type OwnerView, type Owners } from "@/components/partenaire/proprietaires";
import { PageHeader } from "@/components/crm/page-header";
import { AgendaCard, AlertsCard, KpiRow, type Plan } from "@/components/partenaire/planning";
import { PlanningGrid } from "@/components/partenaire/planning-grid";
import { InvoicesView } from "@/components/partenaire/factures";
import { MoreView } from "@/components/partenaire/plus";
import { DOCK } from "@/components/partenaire/views";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
export const metadata: Metadata = { title: "Espace conciergerie — ProClean", robots: { index: false, follow: false }, referrer: "no-referrer" };

type Stats = { upcoming: number; searching: number; in_progress: number; done_month: number; spend_month: number; done_total: number; redo_month: number };
type Listing = { rooms: string[] | null; stays: number; id: string; name: string; platform: string; has_ical: boolean; last_sync_at: string | null; last_sync_error: string | null; price: number | null; checkout_time: string; address: string | null; postal_code: string | null; city: string | null; access_notes: string | null; linen_clean: number; linen_dirty: number; linen_per_stay: number; has_guide: boolean; ref_photos: number; next_checkout: string | null };
type Job = { price: number | null; window_start: string; window_end: string; redo: boolean; tasks_done: number; tasks: number; photos: number; id: string; title: string; date: string; status: string; city: string | null; cleaner: string | null; arrived: boolean; ai_status: string | null; summary: string | null; validated_by: string | null };

type Profile = { kind: "conciergerie" | "proprietaire"; managed?: boolean; name: string; display_name: string; primary: string; accent: string; logo: string | null };
type Cleaner = { id: string; name: string; state: string; online: boolean; last_seen_at: string | null; today: { job: string; title: string; window_start: string; window_end: string; arrived_at: string | null; eta_at: string | null } | null; jobs_done: number; redo: number; rating: number | null; ratings: number; upcoming: number; next_date: string | null; favorite: boolean; blocked: boolean; certified: boolean; identity_ok: boolean };
type Cal = { primary: { platform: string; has_ical: boolean; host: string | null; last_sync_at: string | null; last_sync_error: string | null }; extras: { id: string; platform: string; host: string | null; last_sync_at: string | null; last_sync_error: string | null }[]; blocks: { id: string; start: string; end: string; reason: string | null }[]; feeds: { platform: string; token: string }[] };
type Conflict = { listing_id: string; listing: string; a_start: string; a_end: string; a_source: string; b_start: string; b_end: string; b_source: string };

/** Couleur de marque lisible avec du texte blanc : on fonce tant que le contraste est insuffisant (4,5 : seuil d'accessibilité). */
function readable(hex: string): string {
  const lum = (h: string) => { const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0]! + 0.7152 * v[1]! + 0.0722 * v[2]!; };
  let h = /^#[0-9a-f]{6}$/i.test(hex) ? hex.toLowerCase() : "#1d6fe0";
  for (let i = 0; i < 12 && 1.05 / (lum(h) + 0.05) < 4.5; i++) h = "#" + [1, 3, 5].map((k) => Math.round(parseInt(h.slice(k, k + 2), 16) * 0.88).toString(16).padStart(2, "0")).join("");
  return h;
}
const STATE: Record<string, [string, string]> = { en_route: ["En route", "bg-[var(--a-soft)] text-[var(--a-pri)]"], sur_place: ["Sur place", "bg-[var(--a-okbg)] text-[var(--a-ok)]"], en_controle: ["Contrôle en cours", "bg-[var(--a-warnbg)] text-[var(--a-warn)]"], a_venir: ["Ménage aujourd'hui", "bg-[var(--a-soft)] text-[var(--a-pri)]"], en_ligne: ["En ligne", "bg-[var(--a-okbg)] text-[var(--a-ok)]"], hors_ligne: ["Hors ligne", "bg-[var(--a-bg)] text-[var(--a-mute)]"], suspendu: ["Suspendu", "bg-[var(--a-badbg)] text-[var(--a-bad)]"] };
const hm = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" }).replace(":", " h ");
const ago = (iso: string | null) => { if (!iso) return "jamais"; const m = Math.round((Date.now() - Date.parse(iso)) / 60000); return m < 2 ? "à l'instant" : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : `il y a ${Math.round(m / 1440)} j`; };

const input = "h-10 w-full rounded-lg border border-[var(--a-line)] bg-white px-3 text-[14px]";
const label = "mb-1 block text-[13px] font-medium";

function ListingForm({ token, l }: { token: string; l?: Listing }) {
  return (
    <form action={partnerSaveListingAction.bind(null, token, l?.id ?? null)} className="space-y-3">
      <label className="block"><span className={label}>Nom du logement *</span><input name="name" required minLength={2} defaultValue={l?.name ?? ""} className={input} placeholder="Studio Gare" /></label>
      <label className="block"><span className={label}>Adresse *</span><input name="address" required defaultValue={l?.address ?? ""} className={input} /></label>
      <div className="grid grid-cols-[110px_1fr] gap-3">
        <label className="block"><span className={label}>Code postal *</span><input name="postal_code" required inputMode="numeric" pattern="\d{5}" maxLength={5} defaultValue={l?.postal_code ?? ""} className={input} /></label>
        <label className="block"><span className={label}>Ville</span><input name="city" defaultValue={l?.city ?? ""} className={input} /></label>
      </div>
      <label className="block"><span className={label}>Accès (boîte à clés, code, étage)</span><input name="access_notes" defaultValue={l?.access_notes ?? ""} className={input} /><span className="text-xs text-[var(--a-mute)]">Montré au nettoyeur seulement après qu&apos;il a accepté le ménage.</span></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block"><span className={label}>Plateforme</span><select name="platform" defaultValue={l?.platform ?? "airbnb"} className={input}>{Object.entries(PLATFORMS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="block"><span className={label}>Heure de départ</span><input name="checkout_time" type="time" defaultValue={(l?.checkout_time ?? "11:00").slice(0, 5)} className={input} /></label>
      </div>
      <label className="block"><span className={label}>Lien du calendrier (iCal)</span><input name="ical_url" type="url" placeholder="https://www.airbnb.fr/calendar/ical/…" className={input} /><span className="text-xs text-[var(--a-mute)]">{l?.has_ical ? "Un calendrier est déjà relié : laissez vide pour le garder, ou collez un nouveau lien pour le remplacer." : "Airbnb, Booking, Abritel, SuperHote, Smoobu, Lodgify, Hostaway, Guesty, Beds24… : « exporter le calendrier », puis collez le lien ici."}</span></label>
      {l?.has_ical && <label className="flex items-center gap-2 text-[13px] text-[var(--a-mute)]"><input type="checkbox" name="remove_ical" /> Retirer le calendrier relié</label>}
      <button className="h-12 w-full rounded-2xl bg-[var(--a-pri)] text-base font-extrabold text-white">{l ? "Enregistrer" : "Ajouter ce logement"}</button>
    </form>
  );
}

/** Espace des conciergeries partenaires : tableau de bord, ménages, logements (calendriers, référence, pièces), linge, et connexion par clé d'API. */
export default async function PartnerPage({ params, searchParams }: { params: { token: string }; searchParams: { ok?: string; error?: string; v?: string } }) {
  const token = params.token;
  let brandCss = "";
  const shell = (children: React.ReactNode) => (
    <div className="agent-app min-h-screen bg-[var(--a-bg)] text-[var(--a-ink)]" data-theme={agentPrefs().theme} lang="fr">
      <style dangerouslySetInnerHTML={{ __html: FIELD_CSS + brandCss }} />
      <div className="mx-auto max-w-3xl px-4 pb-16 pt-5">{children}</div>
    </div>
  );
  if (!isToken(token)) return shell(<Gate text="Ce lien n'est pas valide. Demandez un nouveau lien à ProClean Empire." back={{ href: "/connexion", label: "Me connecter" }} />);
  const c = agentClient();
  const { data, error } = await c.rpc("partner_overview", { p_secret: token });
  if (error?.message.startsWith("ABONNEMENT")) return shell(<Activation token={token} error={searchParams.error} />);
  if (error) return shell(<Gate text={agentMessage(error.message)} back={{ href: "/connexion", label: "Me connecter" }} />);
  const o = data as { name: string; today: string; has_api_key: boolean; stats: Stats; listings: Listing[]; jobs: Job[] };
  // Profil et marque : tant que la migration 0104 n'est pas appliquée, l'espace reste celui d'avant.
  const pr = await c.rpc("partner_profile", { p_secret: token });
  const profile = (pr.error ? null : pr.data) as Profile | null;
  const kind = profile?.kind ?? "conciergerie";
  if (profile) { const pri = readable(profile.primary); brandCss = `.agent-app{--a-pri:${pri};--a-soft:color-mix(in srgb, ${pri} 12%, white)}[data-theme="dark"].agent-app,[data-theme="dark"] .agent-app{--a-soft:color-mix(in srgb, ${pri} 25%, black)}`; }
  const managed = !!profile?.managed;
  const VIEWS: readonly (readonly [string, string])[] = managed ? [["tableau", "Tableau de bord"], ["menages", "Ménages"]] : !profile ? [["tableau", "Tableau de bord"], ["menages", "Ménages"], ["logements", "Logements"], ["linge", "Linge"], ["api", "Connexion"]]
    : kind === "conciergerie" ? [["tableau", "Tableau de bord"], ["menages", "Ménages"], ["nettoyeurs", "Nettoyeurs"], ["equipe", "Mon équipe"], ["proprietaires", "Propriétaires"], ["logements", "Logements"], ["factures", "Factures"], ["calendriers", "Calendriers"], ["linge", "Linge"], ["marque", "Ma marque"], ["api", "Connexion"]]
    : [["tableau", "Tableau de bord"], ["menages", "Ménages"], ["nettoyeurs", "Nettoyeurs"], ["equipe", "Mon équipe"], ["logements", "Logements"], ["factures", "Factures"], ["calendriers", "Calendriers"], ["linge", "Linge"]];
  const view = VIEWS.some(([k]) => k === searchParams.v) || (profile && searchParams.v === "plus") ? searchParams.v! : "tableau";
  const invoices = view === "factures" ? await partnerInvoicesAction(token) : null;
  const ownerView = managed ? (((await c.rpc("partner_owner_view", { p_secret: token })).data ?? null) as OwnerView | null) : null;
  const ownerLive = managed && view === "tableau" ? (await ownerLiveAction(token)) : [];
  const owners = profile && kind === "conciergerie" && !managed && view === "proprietaires" ? (((await c.rpc("partner_owners", { p_secret: token })).data ?? null) as Owners | null) : null;
  const cleaners = profile && !managed && (view === "nettoyeurs" || view === "tableau") ? (((await c.rpc("partner_cleaners", { p_secret: token })).data ?? []) as Cleaner[]) : [];
  const conflicts = profile && !managed && (view === "calendriers" || view === "tableau") ? (((await c.rpc("partner_conflicts", { p_secret: token })).data ?? []) as Conflict[]) : [];
  const cals = profile && !managed && view === "calendriers" ? new Map<string, Cal>(await Promise.all(o.listings.map(async (l) => [l.id, (await c.rpc("partner_calendars", { p_secret: token, p_listing: l.id })).data as Cal] as [string, Cal]))) : new Map<string, Cal>();
  const team = profile && !managed && view === "equipe" ? (((await c.rpc("partner_team", { p_secret: token })).data ?? null) as Team | null) : null;
  const laundry = profile && !managed && view === "linge" ? (((await c.rpc("partner_laundry", { p_secret: token })).data ?? null) as Laundry | null) : null;
  const laundryPlan = laundry ? (((await c.rpc("partner_laundry_plan", { p_secret: token, p_days: 21 })).data ?? []) as LaundryStep[]) : [];
  const nearby: Record<string, Laundromat[]> = {};
  if (laundry) await Promise.all(laundry.listings.slice(0, 6).map(async (l) => { const pt = await geocode({ address: l.address, postal_code: l.postal_code, city: l.city }).catch(() => null); nearby[l.id] = pt ? await nearbyLaundries(pt.lat, pt.lng) : []; }));
  const plan = profile && !managed && view === "tableau" ? (((await c.rpc("partner_planning", { p_secret: token, p_days: 30 })).data ?? null) as Plan | null) : null;
  const host = headers().get("host"), site = `${headers().get("x-forwarded-proto") ?? "https"}://${host}`;
  const guides = view === "logements" ? new Map<string, any>(await Promise.all(o.listings.filter((l) => l.has_guide).map(async (l) => [l.id, (await c.rpc("partner_guide", { p_secret: token, p_listing: l.id })).data] as [string, any]))) : new Map<string, any>();
  const fresh = cookies().get("partner_key")?.value ?? null;
  const live = managed ? [] : view === "tableau" || view === "menages" || view === "nettoyeurs" ? await partnerLiveAction(token) : [];
  const liveBlock = live.length > 0 ? <div className="mb-4"><h2 className="mb-2 px-1 text-[13px] font-extrabold uppercase tracking-wider text-[var(--a-mute)]">En direct aujourd&apos;hui</h2><LiveTracking mode="partner" token={token} initial={live} /></div> : null;
  const today = o.today, s = o.stats;
  const href = (v: string) => `/partenaire/${token}?v=${v}`;
  const card = "pce-card rounded-2xl border border-border/60 bg-card p-5 shadow-[0_1px_2px_rgba(17,18,20,0.04)]";
  const h2 = "mb-3 mt-8 text-[15px] font-semibold tracking-tight text-foreground";
  const upcoming = o.jobs.filter((j) => j.date >= today && j.status !== "validee"), past = o.jobs.filter((j) => j.date < today || j.status === "validee").reverse();
  const pill = (j: Job) => <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-extrabold ${j.status === "validee" ? "bg-[var(--a-okbg)] text-[var(--a-ok)]" : j.status === "ouverte" ? "bg-[var(--a-warnbg)] text-[var(--a-warn)]" : j.status === "a_reprendre" ? "bg-[var(--a-badbg)] text-[var(--a-bad)]" : "bg-[var(--a-soft)] text-[var(--a-pri)]"}`}>{j.status === "ouverte" ? "Recherche d'un nettoyeur" : j.status === "acceptee" ? (j.arrived ? "En cours" : "Accepté") : j.status === "validee" ? "Fait et contrôlé" : j.status === "a_verifier" ? "En contrôle" : JOB_STATUS[j.status] ?? j.status}</span>;
  const jobRow = (j: Job) => (
    <div key={j.id} className={`${card} flex flex-col gap-3 sm:flex-row sm:items-center`}>
      <div className="min-w-0 sm:flex-1">
        <div className="truncate text-[16px] font-extrabold">{j.title}</div>
        <div className="text-[13px] text-[var(--a-mute)]">{j.date === today ? "Aujourd'hui" : dayFr(j.date)} · {slot(j.window_start, j.window_end)}{j.cleaner ? ` · ${j.cleaner}` : ""}{j.price != null ? ` · ${eur(j.price)} HT` : ""}</div>
        {(j.tasks > 0 || j.photos > 0) && j.status !== "ouverte" && <div className="text-[12px] text-[var(--a-mute)]">{j.tasks > 0 ? `Tâches ${j.tasks_done}/${j.tasks}` : ""}{j.tasks > 0 && j.photos > 0 ? " · " : ""}{j.photos > 0 ? `${j.photos} photo${j.photos > 1 ? "s" : ""}` : ""}{j.redo ? " · reprise demandée" : ""}</div>}
        {j.status === "validee" && j.summary && j.ai_status === "ok" && <div className="mt-0.5 text-[12px] text-[var(--a-mute)]">Contrôle : {j.summary}</div>}
      </div>
      <div className="flex shrink-0 items-center justify-between gap-3">{pill(j)}{j.cleaner && <Link href={`/partenaire/${token}/menage/${j.id}`} className="flex h-10 shrink-0 items-center rounded-full bg-[var(--a-bg)] px-4 text-[13px] font-extrabold text-[var(--a-pri)]">Messages et avis</Link>}</div>
    </div>
  );
  // Ce qu''il reste à faire pour que tout tourne tout seul.
  const todo: { text: string; v: string }[] = [];
  if (!o.listings.length) todo.push({ text: "Ajoutez votre premier logement", v: "logements" });
  for (const l of o.listings) {
    if (!l.has_ical) todo.push({ text: `${l.name} : reliez son calendrier pour que les ménages se créent tout seuls`, v: "logements" });
    else if (l.last_sync_error) todo.push({ text: `${l.name} : le calendrier ne répond pas, vérifiez le lien`, v: "logements" });
    if (l.price == null) todo.push({ text: `${l.name} : tarif du ménage en attente chez ProClean (rien n'est publié avant)`, v: "logements" });
    if (l.linen_per_stay > 0 && l.linen_clean < l.linen_per_stay) todo.push({ text: `${l.name} : pas assez de linge propre (${l.linen_clean} sur ${l.linen_per_stay})`, v: "linge" });
    if (!l.has_guide) todo.push({ text: `${l.name} : faites la référence du logement (photos ou vidéo)`, v: "logements" });
  }
  for (const x of conflicts.slice(0, 3)) todo.unshift({ text: `${x.listing} : double réservation possible (${dayFr(x.a_start)} → ${dayFr(x.a_end)} chevauche ${dayFr(x.b_start)} → ${dayFr(x.b_end)})`, v: "calendriers" });
  const brand = profile?.display_name ?? o.name;
  const TITLES: Record<string, [string, string]> = {
    tableau: ["Tableau de bord", "Vos ménages du jour, ce qui reste à faire et vos prochains départs."],
    menages: ["Ménages", "Les ménages à venir, en cours et terminés, avec le nettoyeur et le contrôle."],
    nettoyeurs: ["Nettoyeurs", "Qui travaille chez vous, en direct. Favoris et blocage."],
    proprietaires: ["Propriétaires", "Invitez vos propriétaires : un espace en lecture seule, à votre marque."],
    equipe: ["Mon équipe", "Vos propres nettoyeurs (indépendants ou entreprises), leurs vérifications et leurs pièces."],
    logements: ["Logements", "Vos logements, leur référence, leurs consignes et leur calendrier."],
    calendriers: ["Calendriers", "Reliez vos plateformes, bloquez des dates et protégez vos calendriers."],
    linge: ["Linge", "Le stock de linge propre de chaque logement."],
    factures: ["Factures", "Vos factures ProClean, ce qui reste à régler et vos reçus."],
    plus: ["Plus", ""],
    marque: ["Ma marque", "Votre logo, votre nom et vos couleurs sur cet espace."],
    api: ["Connexion", "Branchez votre logiciel de gestion."]
  };
  const frame = (children: React.ReactNode) => profile
    ? <PartnerShell token={token} views={VIEWS} view={view} name={brand} logo={profile.logo} primaryHex={/^#[0-9a-f]{6}$/i.test(profile.primary) ? profile.primary : "#1d6fe0"} kind={kind}>
        <PageHeader title={TITLES[view]?.[0] ?? brand} subtitle={TITLES[view]?.[1] || undefined} />
        {children}
      </PartnerShell>
    : shell(children);
  const more = view === "plus" && <MoreView token={token} items={VIEWS.filter(([k]) => !DOCK.some(([d]) => d === k)).map(([key, label]) => ({ key, label, sub: TITLES[key]?.[1] ?? "" }))} />;
  if (managed && more) return frame(more);
  if (managed && ownerView) return frame(<OwnerSpace token={token} view={view} data={ownerView} live={ownerLive} name={profile?.name ?? ""} />);
  return frame(
    <>
      {!profile && <header className="mb-3">
        <span className="text-[26px] font-extrabold tracking-tight text-[var(--a-pri)]">ProClean</span>
        <h1 className="mt-1 text-[28px] font-extrabold leading-tight tracking-tight">{brand}</h1>
      </header>}
      {!profile && <nav aria-label="Rubriques" className="-mx-1 mb-4 flex gap-1 overflow-x-auto pb-1">
        {VIEWS.map(([k, label]) => <Link key={k} href={href(k)} aria-current={view === k ? "page" : undefined} className={`shrink-0 rounded-full px-4 py-2 text-[14px] font-extrabold ${view === k ? "bg-[var(--a-pri)] text-white" : "bg-[var(--a-card)] text-[var(--a-mute)]"}`}>{label}</Link>)}
      </nav>}
      {searchParams.error && <div role="alert" className="mb-3 rounded-2xl bg-[var(--a-badbg)] p-3 text-sm font-semibold text-[var(--a-bad)]">{searchParams.error}</div>}
      {searchParams.ok && <div role="status" className="mb-3 rounded-2xl bg-[var(--a-okbg)] p-3 text-sm font-semibold text-[var(--a-ok)]">{searchParams.ok}</div>}

      {view === "tableau" && (
        <>
          {liveBlock}
          {plan && <div className="mb-6 space-y-4"><KpiRow plan={plan} /><div className="grid gap-4 xl:grid-cols-2"><AlertsCard plan={plan} href={href} /><AgendaCard plan={plan} /></div><PlanningGrid plan={plan} /></div>}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {([["Aujourd'hui", String(s.in_progress), "ménage(s) en cours", "menages"], ["7 prochains jours", String(s.upcoming), "ménage(s) prévus", "menages"], ["Ce mois-ci", String(s.done_month), "ménage(s) faits", "menages"], ["Ce mois-ci", eur(s.spend_month), "HT de ménages", "menages"]] as [string, string, string, string][]).map(([l, v, sub, to], i) => (
              <Link key={i} href={href(to)} className={card}><div className="text-[12px] font-bold text-[var(--a-mute)]">{l}</div><div className="num mt-1 text-[26px] font-extrabold leading-none text-[var(--a-pri)]">{v}</div><div className="mt-1 text-[12px] text-[var(--a-mute)]">{sub}</div></Link>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-4 text-center">
            <Link href={href("logements")} className={card}><div className="num text-[20px] font-extrabold">{o.listings.filter((l) => l.has_ical).length}/{o.listings.length}</div><div className="text-[12px] text-[var(--a-mute)]">calendriers reliés</div></Link>
            <Link href={href("menages")} className={card}><div className={`num text-[20px] font-extrabold ${s.searching ? "text-[var(--a-warn)]" : ""}`}>{s.searching}</div><div className="text-[12px] text-[var(--a-mute)]">en recherche d&apos;un nettoyeur</div></Link>
            <Link href={href("menages")} className={card}><div className={`num text-[20px] font-extrabold ${s.redo_month ? "text-[var(--a-bad)]" : ""}`}>{s.redo_month}</div><div className="text-[12px] text-[var(--a-mute)]">reprise(s) ce mois-ci</div></Link>
          </div>

          {profile && cleaners.length > 0 && <Link href={href("nettoyeurs")} className={`${card} mt-2 flex items-center justify-between text-[14px] font-bold`}><span>{cleaners.filter((x) => ["en_route", "sur_place", "a_venir", "en_controle"].includes(x.state)).length} nettoyeur(s) sur vos ménages aujourd&apos;hui · {cleaners.filter((x) => x.online).length} en ligne</span><span className="text-[13px] font-extrabold text-[var(--a-pri)]">Gérer</span></Link>}

          <h2 className={h2}>À faire</h2>
          {!todo.length ? <p className={`${card} text-[15px] font-bold text-[var(--a-ok)]`}>Tout est en place : vos ménages se créent et se suivent tout seuls. ✔</p> : (
            <div className="space-y-2">{todo.slice(0, 8).map((t, i) => <Link key={i} href={href(t.v)} className={`${card} flex items-center justify-between gap-3 text-[14px] font-semibold`}><span>{t.text}</span><span className="shrink-0 text-[13px] font-extrabold text-[var(--a-pri)]">Ouvrir</span></Link>)}</div>
          )}

          <h2 className={h2}>Prochains ménages</h2>
          {!upcoming.length ? <p className={`${card} text-center text-[15px] text-[var(--a-mute)]`}>Aucun ménage prévu. Ils apparaissent dès qu&apos;une réservation arrive dans un calendrier relié.</p> : <div className="grid gap-3 lg:grid-cols-2">{upcoming.slice(0, 6).map(jobRow)}</div>}
          {upcoming.length > 5 && <Link href={href("menages")} className="mt-2 block text-center text-[14px] font-extrabold text-[var(--a-pri)]">Voir les {upcoming.length} ménages à venir</Link>}

          <h2 className={h2}>Prochains départs par logement</h2>
          {!o.listings.length ? <p className={`${card} text-center text-[15px] text-[var(--a-mute)]`}>Aucun logement.</p> : (
            <div className={`${card} divide-y divide-[var(--a-line)] !p-0`}>{o.listings.map((l) => (
              <div key={l.id} className="flex items-center gap-3 px-4 py-3 text-[14px]"><div className="min-w-0 flex-1"><b className="block truncate">{l.name}</b><span className="text-[12px] text-[var(--a-mute)]">{l.stays} réservation{l.stays > 1 ? "s" : ""} à venir · linge propre {l.linen_clean}</span></div><span className="shrink-0 text-right text-[13px] font-bold">{l.next_checkout ? dayFr(l.next_checkout) : <span className="font-normal text-[var(--a-mute)]">aucun départ connu</span>}</span></div>
            ))}</div>
          )}
        </>
      )}

      {view === "menages" && (
        <>
          {liveBlock}
          <h2 className={h2}>À venir et en cours ({upcoming.length})</h2>
          {!upcoming.length ? <p className={`${card} text-center text-[15px] text-[var(--a-mute)]`}>Aucun ménage prévu.</p> : <div className="grid gap-3 lg:grid-cols-2">{upcoming.map(jobRow)}</div>}
          <h2 className={h2}>Faits (30 derniers jours)</h2>
          {!past.length ? <p className={`${card} text-center text-[15px] text-[var(--a-mute)]`}>Aucun ménage terminé pour l&apos;instant.</p> : <div className="grid gap-3 lg:grid-cols-2">{past.map(jobRow)}</div>}
          <p className="px-2 pt-4 text-center text-xs text-[var(--a-mute)]">Depuis le début : {s.done_total} ménage{s.done_total > 1 ? "s" : ""} fait{s.done_total > 1 ? "s" : ""} et contrôlé{s.done_total > 1 ? "s" : ""}.</p>
        </>
      )}

      {view === "logements" && (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {o.listings.map((l) => { const g = guides.get(l.id); return (
            <details key={l.id} className={card}>
              <summary className="flex cursor-pointer list-none items-center gap-3">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[17px] font-extrabold">{l.name}</div>
                  <div className="text-[13px] text-[var(--a-mute)]">{l.city ?? ""} · {l.has_ical ? (l.last_sync_error ? "calendrier en erreur" : "calendrier relié") : "calendrier non relié"}{l.next_checkout ? ` · prochain départ ${dayFr(l.next_checkout)}` : ""}</div>
                  <div className="mt-1 flex flex-wrap gap-1.5 text-[11px] font-extrabold">
                    <span className={`rounded-full px-2 py-0.5 ${l.price != null ? "bg-[var(--a-okbg)] text-[var(--a-ok)]" : "bg-[var(--a-warnbg)] text-[var(--a-warn)]"}`}>{l.price != null ? `Ménage ${eur(l.price)} HT` : "Tarif en attente (ProClean)"}</span>
                    <span className={`rounded-full px-2 py-0.5 ${l.has_guide ? "bg-[var(--a-okbg)] text-[var(--a-ok)]" : "bg-[var(--a-soft)] text-[var(--a-pri)]"}`}>{l.has_guide ? "Référence faite" : "Référence à faire"}</span>
                  </div>
                </div>
                <span className="text-[13px] font-extrabold text-[var(--a-pri)]">Ouvrir</span>
              </summary>
              <div className="mt-4 space-y-5 border-t border-[var(--a-line)] pt-4">
                {l.last_sync_error && <p className="rounded-2xl bg-[var(--a-badbg)] p-3 text-[13px] font-semibold text-[var(--a-bad)]">Le calendrier ne répond pas : {l.last_sync_error}. Vérifiez le lien.</p>}
                <section>
                  <b className="mb-1 block text-[15px]">Référence du logement ({l.ref_photos} image{l.ref_photos > 1 ? "s" : ""})</b>
                  <p className="mb-2 text-[13px] text-[var(--a-mute)]">Filmez ou photographiez le logement propre, une fois. L&apos;IA en tire le guide de ménage pour le nettoyeur et compare ensuite chaque ménage à cet état.</p>
                  <RefUpload listing={l.id} endpoint="/api/partenaire/photo" token={token} dark />
                  {l.ref_photos > 0 && <form action={partnerAnalyzeAction.bind(null, token, l.id)} className="mt-2"><button className="h-11 rounded-xl bg-[var(--a-pri)] px-4 text-sm font-extrabold text-white">{l.has_guide ? "Refaire le guide" : "Faire rédiger le guide par l'IA"}</button></form>}
                  {g && <div className="mt-3 rounded-2xl bg-[var(--a-bg)] p-3 text-[13px]">{g.summary && <p className="text-[var(--a-mute)]">{g.summary}</p>}{(g.rooms ?? []).map((r: any) => <div key={r.room} className="mt-1.5"><b>{r.room}</b><ul className="list-disc pl-5">{(r.steps ?? []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div>)}</div>}
                </section>
                <section>
                  <b className="mb-1 block text-[15px]">Plan du logement : les pièces</b>
                  <p className="mb-2 text-[13px] text-[var(--a-mute)]">Listez toutes les pièces, une par ligne. L&apos;IA connaît alors le lieu et redemande au nettoyeur de filmer toute pièce qu&apos;elle ne voit pas. Vide : elle travaille seulement à partir du film.</p>
                  <form action={partnerRoomsAction.bind(null, token, l.id)} className="space-y-2"><textarea name="rooms" rows={5} defaultValue={(l.rooms ?? []).join("\n")} placeholder={"Cuisine\nSalon\nChambre 1\nChambre 2\nDouche\nWC"} className="w-full rounded-xl border border-[var(--a-line)] bg-[var(--a-bg)] p-3 text-[15px]" /><button className="h-11 rounded-xl border border-[var(--a-pri)] px-4 text-sm font-extrabold text-[var(--a-pri)]">Enregistrer le plan</button></form>
                </section>
                <section>
                  <b className="mb-1 block text-[15px]">Points d&apos;attention</b>
                  <p className="mb-2 text-[13px] text-[var(--a-mute)]">Ce à quoi le nettoyeur doit faire attention chez vous, un point par ligne.</p>
                  <form action={partnerAttentionAction.bind(null, token, l.id)} className="space-y-2"><textarea name="attention" rows={3} defaultValue={((guides.get(l.id)?.attention ?? []) as string[]).join("\n")} placeholder={"Parquet fragile : pas d'eau\nNe pas déplacer le piano"} className="w-full rounded-xl border border-[var(--a-line)] bg-[var(--a-bg)] p-3 text-[15px]" /><button className="h-11 rounded-xl border border-[var(--a-pri)] px-4 text-sm font-extrabold text-[var(--a-pri)]">Enregistrer</button></form>
                </section>
                <section><b className="mb-2 block text-[15px]">Informations et calendrier</b><ListingForm token={token} l={l} /></section>
              </div>
            </details>
          ); })}
          <details className={card} open={!o.listings.length}>
            <summary className="cursor-pointer list-none text-[16px] font-extrabold text-[var(--a-pri)]">+ Ajouter un logement</summary>
            <div className="mt-4"><ListingForm token={token} /></div>
          </details>
        </div>
      )}

      {more}

      {view === "factures" && <InvoicesView token={token} invoices={invoices} />}

      {view === "nettoyeurs" && (
        <>
          {liveBlock}
          <p className="mb-3 text-[14px] text-[var(--a-mute)]">Les nettoyeurs venus chez vous. Leur position n&apos;est visible que pendant leur trajet vers votre logement. <b>Favori</b> : il reçoit vos ménages en priorité. <b>Bloquer</b> : il ne reçoit plus vos ménages.</p>
          {cleaners.length > 0 && <div className="mb-3 flex flex-wrap gap-2 text-[13px] font-extrabold">{(["en_route", "sur_place", "en_controle", "en_ligne"] as const).map((k) => { const n = cleaners.filter((x) => x.state === k).length; return n ? <span key={k} className={`rounded-full px-3 py-1 ${STATE[k]![1]}`}>{n} {STATE[k]![0].toLowerCase()}</span> : null; })}</div>}
          {!cleaners.length ? <p className={`${card} text-center text-[15px] text-[var(--a-mute)]`}>Aucun nettoyeur pour l&apos;instant : ils apparaissent ici dès qu&apos;un ménage de vos logements est accepté.</p> : (
            <div className="grid gap-3 xl:grid-cols-2">{cleaners.map((x) => (
              <div key={x.id} className={card}>
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2"><b className="text-[17px]">{x.name}</b>{x.favorite && <span title="Favori">⭐</span>}{x.blocked && <span className="rounded-full bg-[var(--a-badbg)] px-2 py-0.5 text-[11px] font-extrabold text-[var(--a-bad)]">Bloqué</span>}</div>
                    <div className="mt-0.5 text-[13px] text-[var(--a-mute)]">{x.rating != null ? `${x.rating} ★ (${x.ratings} avis) · ` : ""}{x.jobs_done} ménage{x.jobs_done > 1 ? "s" : ""} fait{x.jobs_done > 1 ? "s" : ""}{x.redo ? ` · ${x.redo} reprise${x.redo > 1 ? "s" : ""}` : ""}{x.next_date ? ` · prochain ${dayFr(x.next_date)}` : ""}{x.state === "en_ligne" || x.state === "hors_ligne" ? ` · vu ${ago(x.last_seen_at)}` : ""}</div>
                    <div className="mt-1 flex flex-wrap gap-1.5 text-[11px] font-extrabold">{x.certified && <span className="rounded-full bg-[var(--a-okbg)] px-2 py-0.5 text-[var(--a-ok)]">Certifié</span>}{x.identity_ok && <span className="rounded-full bg-[var(--a-okbg)] px-2 py-0.5 text-[var(--a-ok)]">Identité vérifiée</span>}</div>
                    {x.today && <div className="mt-2 rounded-2xl bg-[var(--a-bg)] p-2.5 text-[13px]"><b>{x.today.title}</b> · {slot(x.today.window_start, x.today.window_end)}{x.today.arrived_at ? ` · arrivé à ${hm(x.today.arrived_at)}` : x.today.eta_at ? ` · arrivée estimée ${hm(x.today.eta_at)}` : ""}</div>}
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-extrabold ${STATE[x.state]?.[1] ?? ""}`}>{STATE[x.state]?.[0] ?? x.state}</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {!x.blocked && <form action={partnerCleanerPrefAction.bind(null, token, x.id, "favorite", !x.favorite)}><button className="h-10 rounded-xl border border-[var(--a-pri)] px-3 text-[13px] font-extrabold text-[var(--a-pri)]">{x.favorite ? "Retirer des favoris" : "⭐ Favori"}</button></form>}
                  {x.blocked ? <form action={partnerCleanerPrefAction.bind(null, token, x.id, "block", false)}><button className="h-10 rounded-xl border border-[var(--a-line)] px-3 text-[13px] font-extrabold">Débloquer</button></form> : (
                    <details className="relative"><summary className="flex h-10 cursor-pointer list-none items-center rounded-xl border border-[var(--a-line)] px-3 text-[13px] font-extrabold text-[var(--a-bad)]">Bloquer</summary>
                      <form action={partnerCleanerPrefAction.bind(null, token, x.id, "block", true)} className="mt-2 space-y-2 rounded-2xl bg-[var(--a-bg)] p-3 text-[13px]"><p>{x.name} ne recevra plus vos ménages. {x.upcoming ? `Ses ${x.upcoming} ménage(s) déjà accepté(s) restent prévus : ProClean les remplace sur demande.` : ""}</p><button className="h-10 rounded-xl bg-[var(--a-bad)] px-3 font-extrabold text-white">Confirmer le blocage</button></form></details>
                  )}
                </div>
              </div>))}</div>
          )}
        </>
      )}

      {view === "proprietaires" && (owners ? <OwnersView token={token} data={owners} /> : <p className={`${card} text-center text-[15px] text-[var(--a-mute)]`}>Cette rubrique sera disponible très bientôt.</p>)}

      {view === "equipe" && (team ? <TeamView token={token} team={team} /> : <p className={`${card} text-center text-[15px] text-[var(--a-mute)]`}>Cette rubrique sera disponible très bientôt.</p>)}

      {view === "calendriers" && (
        <>
          <p className="mb-3 text-[14px] text-[var(--a-mute)]">Reliez tous les calendriers d&apos;un logement, bloquez des dates, et collez nos liens dans Airbnb, Abritel ou Booking : une réservation prise sur l&apos;une bloque les autres. Airbnb relit un lien toutes les 3 h environ, Abritel jusqu&apos;à 24 h : la protection n&apos;est pas instantanée.</p>
          {conflicts.length > 0 && <div role="alert" className="mb-3 space-y-1 rounded-2xl bg-[var(--a-badbg)] p-3 text-[13px] font-semibold text-[var(--a-bad)]"><b className="block text-[14px]">Double réservation possible</b>{conflicts.map((x, i) => <p key={i}>{x.listing} : {x.a_source} {dayFr(x.a_start)} → {dayFr(x.a_end)} et {x.b_source} {dayFr(x.b_start)} → {dayFr(x.b_end)}</p>)}</div>}
          {!o.listings.length ? <p className={`${card} text-center text-[15px] text-[var(--a-mute)]`}>Ajoutez d&apos;abord un logement (rubrique Logements).</p> : (
            <div className="grid items-start gap-4 lg:grid-cols-2">{o.listings.map((l) => { const k = cals.get(l.id); return (
              <details key={l.id} className={card}>
                <summary className="flex cursor-pointer list-none items-center gap-3"><div className="min-w-0 flex-1"><div className="truncate text-[17px] font-extrabold">{l.name}</div><div className="text-[13px] text-[var(--a-mute)]">{1 + (k?.extras.length ?? 0) - (l.has_ical ? 0 : 1)} calendrier(s) relié(s) · {k?.blocks.length ?? 0} blocage(s){k?.feeds.length ? ` · ${k.feeds.length} lien(s) d'export` : ""}</div></div><span className="text-[13px] font-extrabold text-[var(--a-pri)]">Ouvrir</span></summary>
                {k && (
                  <div className="mt-4 space-y-5 border-t border-[var(--a-line)] pt-4">
                    <section>
                      <b className="mb-2 block text-[15px]">1. Calendriers reliés (réservations reçues)</b>
                      <ul className="space-y-1.5 text-[13px]">
                        <li className="flex items-center gap-2 rounded-xl bg-[var(--a-bg)] p-2.5"><span className="min-w-0 flex-1"><b>{PLATFORMS[k.primary.platform as keyof typeof PLATFORMS] ?? k.primary.platform}</b> (principal) · {k.primary.has_ical ? (k.primary.last_sync_error ? <span className="text-[var(--a-bad)]">erreur : {k.primary.last_sync_error}</span> : `${k.primary.host ?? ""} · ${ago(k.primary.last_sync_at)}`) : "non relié : rubrique Logements"}</span></li>
                        {k.extras.map((e) => (<li key={e.id} className="flex items-center gap-2 rounded-xl bg-[var(--a-bg)] p-2.5"><span className="min-w-0 flex-1"><b>{PLATFORMS[e.platform as keyof typeof PLATFORMS] ?? e.platform}</b> · {e.last_sync_error ? <span className="text-[var(--a-bad)]">erreur : {e.last_sync_error}</span> : `${e.host ?? ""} · ${ago(e.last_sync_at)}`}</span><form action={partnerRemoveCalendarAction.bind(null, token, e.id)}><button className="h-9 rounded-lg border border-[var(--a-line)] px-2.5 text-[12px] font-extrabold text-[var(--a-bad)]">Retirer</button></form></li>))}
                      </ul>
                      {k.extras.length < 4 && (
                        <form action={partnerAddCalendarAction.bind(null, token, l.id)} className="mt-3 grid grid-cols-[130px_1fr] gap-2">
                          <select name="platform" defaultValue="abritel" className={input}>{Object.entries(PLATFORMS).map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
                          <input name="ical_url" type="url" required placeholder="https://… lien iCal à importer" className={input} />
                          <button className="col-span-2 h-11 rounded-xl border border-[var(--a-pri)] text-sm font-extrabold text-[var(--a-pri)]">Relier ce calendrier</button>
                        </form>
                      )}
                    </section>
                    <section>
                      <b className="mb-1 block text-[15px]">2. Dates bloquées</b>
                      <p className="mb-2 text-[13px] text-[var(--a-mute)]">Propriétaire sur place, travaux… Le motif reste chez vous : les plateformes ne reçoivent que « Indisponible ».</p>
                      {k.blocks.length > 0 && <ul className="mb-2 space-y-1.5 text-[13px]">{k.blocks.map((b) => (<li key={b.id} className="flex items-center gap-2 rounded-xl bg-[var(--a-bg)] p-2.5"><span className="min-w-0 flex-1"><b>{dayFr(b.start)} → {dayFr(b.end)}</b>{b.reason ? ` · ${b.reason}` : ""}</span><form action={partnerRemoveBlockAction.bind(null, token, b.id)}><button className="h-9 rounded-lg border border-[var(--a-line)] px-2.5 text-[12px] font-extrabold">Retirer</button></form></li>))}</ul>}
                      <form action={partnerAddBlockAction.bind(null, token, l.id)} className="grid grid-cols-2 gap-2">
                        <label className="block"><span className="text-[12px] font-bold">Du</span><input name="start" type="date" required className={input} /></label>
                        <label className="block"><span className="text-[12px] font-bold">Au (jour où il se libère)</span><input name="end" type="date" required className={input} /></label>
                        <input name="reason" maxLength={80} placeholder="Motif (privé, facultatif)" className={`${input} col-span-2`} />
                        <button className="col-span-2 h-11 rounded-xl border border-[var(--a-pri)] text-sm font-extrabold text-[var(--a-pri)]">Bloquer ces dates</button>
                      </form>
                    </section>
                    <section>
                      <b className="mb-1 block text-[15px]">3. Bloquer les autres plateformes (liens d&apos;export)</b>
                      <p className="mb-2 text-[13px] text-[var(--a-mute)]">Collez le lien dans la plateforme : Airbnb › Calendrier › Disponibilité › Synchroniser les calendriers › Importer ; Abritel › Calendrier › Importer ; Booking › Tarifs et disponibilités › Synchroniser le calendrier. Le lien d&apos;une plateforme ne contient pas ses propres réservations.</p>
                      <div className="space-y-2">{(["airbnb", "abritel", "booking", "autre"] as const).map((pf) => { const f = k.feeds.find((x) => x.platform === pf); return (
                        <div key={pf} className="rounded-xl bg-[var(--a-bg)] p-2.5 text-[13px]">
                          <div className="flex items-center justify-between gap-2"><b>Pour {PLATFORMS[pf]}</b>{f ? <form action={partnerFeedAction.bind(null, token, l.id, pf, true)}><button className="h-8 rounded-lg border border-[var(--a-line)] px-2 text-[11px] font-extrabold">Nouveau lien</button></form> : <form action={partnerFeedAction.bind(null, token, l.id, pf, false)}><button className="h-9 rounded-lg bg-[var(--a-pri)] px-3 text-[12px] font-extrabold text-white">Créer le lien</button></form>}</div>
                          {f && <input readOnly value={`${site}/api/calendrier/conciergerie/${f.token}.ics`} aria-label={`Lien d'export pour ${PLATFORMS[pf]}`} className="mt-2 w-full select-all rounded-lg border border-[var(--a-line)] bg-[var(--a-card)] px-2 py-2 font-mono text-[11px]" />}
                        </div>); })}</div>
                    </section>
                  </div>
                )}
              </details>
            ); })}</div>
          )}
        </>
      )}

      {view === "marque" && profile && kind === "conciergerie" && (
        <form action={partnerBrandAction.bind(null, token)} className={`${card} space-y-4`}>
          <b className="block text-[16px]">Votre marque</b>
          <p className="text-[13px] text-[var(--a-mute)]">Votre logo, votre nom et vos couleurs remplacent ceux de ProClean sur cet espace. Vos propriétaires et vos équipes voient votre marque.</p>
          {profile.logo && /* eslint-disable-next-line @next/next/no-img-element */ <img src={profile.logo} alt="Logo actuel" className="h-16 w-auto max-w-[200px] rounded-lg border border-[var(--a-line)] bg-white object-contain p-1" />}
          <label className="block"><span className={label}>Nom affiché</span><input name="display_name" maxLength={60} defaultValue={profile.display_name} className={input} /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block"><span className={label}>Couleur principale</span><input name="primary_color" type="color" defaultValue={profile.primary} className="h-11 w-full rounded-xl border border-[var(--a-line)] bg-[var(--a-bg)] p-1" /></label>
            <label className="block"><span className={label}>Couleur d&apos;accent</span><input name="accent_color" type="color" defaultValue={profile.accent} className="h-11 w-full rounded-xl border border-[var(--a-line)] bg-[var(--a-bg)] p-1" /></label>
          </div>
          <label className="block"><span className={label}>Logo (PNG, JPEG ou WebP, 300 Ko au plus)</span><input name="logo" type="file" accept="image/png,image/jpeg,image/webp" className="w-full text-[14px]" /></label>
          {profile.logo && <label className="flex items-center gap-2 text-[13px] text-[var(--a-mute)]"><input type="checkbox" name="remove_logo" /> Retirer le logo actuel</label>}
          <button className="h-12 w-full rounded-2xl bg-[var(--a-pri)] text-base font-extrabold text-white">Enregistrer ma marque</button>
          <p className="text-xs text-[var(--a-mute)]">Une couleur trop claire est assombrie automatiquement pour que le texte reste lisible.</p>
        </form>
      )}

      {view === "linge" && laundry && <div className="mb-8"><LaundryView token={token} data={laundry} plan={laundryPlan} nearby={nearby} /></div>}

      {view === "linge" && (
        <>
          <p className="mb-3 text-[14px] text-[var(--a-mute)]">Le stock baisse à chaque ménage et remonte quand le livreur dépose du linge propre. Corrigez le nombre si vous déposez du linge vous-même.</p>
          {!o.listings.length ? <p className={`${card} text-center text-[15px] text-[var(--a-mute)]`}>Aucun logement.</p> : (
            <div className="space-y-2">{o.listings.map((l) => (
              <div key={l.id} className={card}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0"><b className="block truncate text-[16px]">{l.name}</b><span className="text-[13px] text-[var(--a-mute)]">{l.linen_clean} propre{l.linen_clean > 1 ? "s" : ""} · {l.linen_dirty} sale{l.linen_dirty > 1 ? "s" : ""} · {l.linen_per_stay} par séjour</span></div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-extrabold ${l.linen_clean >= l.linen_per_stay ? "bg-[var(--a-okbg)] text-[var(--a-ok)]" : "bg-[var(--a-badbg)] text-[var(--a-bad)]"}`}>{l.linen_clean >= l.linen_per_stay ? `Assez pour ${l.linen_per_stay ? Math.floor(l.linen_clean / l.linen_per_stay) : "∞"} séjour(s)` : "À réapprovisionner"}</span>
                </div>
                <form action={partnerLinenAction.bind(null, token, l.id)} className="mt-3 flex items-end gap-2"><label className="flex-1"><span className={label}>Parures propres sur place</span><input name="clean" type="number" min={0} max={200} defaultValue={l.linen_clean} className={input} /></label><button className="h-11 rounded-xl border border-[var(--a-pri)] px-4 text-sm font-extrabold text-[var(--a-pri)]">Mettre à jour</button></form>
              </div>
            ))}</div>
          )}
        </>
      )}

      {view === "api" && (
        <div className={`${card} space-y-3 text-[14px]`}>
          <b className="block text-[16px]">Connecter votre logiciel</b>
          <p className="text-[var(--a-mute)]">Le plus simple est le lien de calendrier de chaque logement (rubrique Logements). Si votre logiciel n&apos;en propose pas, il peut nous envoyer les réservations directement avec une clé d&apos;API.</p>
          {fresh && <div className="rounded-2xl bg-[var(--a-okbg)] p-3"><b className="block text-[var(--a-ok)]">Votre clé (affichée une seule fois) :</b><input readOnly value={fresh} aria-label="Clé d'API" className="mt-1 w-full select-all rounded-lg border border-[var(--a-line)] bg-[var(--a-bg)] px-2 py-2 font-mono text-xs" /></div>}
          <form action={partnerApiKeyAction.bind(null, token)}><button className="h-11 rounded-xl border border-[var(--a-pri)] px-4 text-sm font-extrabold text-[var(--a-pri)]">{o.has_api_key ? "Créer une nouvelle clé (l'ancienne cesse de marcher)" : "Créer ma clé d'API"}</button></form>
          <details open={!!fresh}><summary className="cursor-pointer font-bold text-[var(--a-pri)]">Mode d&apos;emploi pour votre technicien</summary>
            <pre className="mt-2 overflow-x-auto rounded-xl bg-[var(--a-bg)] p-3 text-[11px] leading-relaxed">{`En-tête de chaque appel :
  Authorization: Bearer pk_…

Lire vos logements (avec leur id) et vos ménages :
  GET  https://proclean-crm.vercel.app/api/partenaire/menages

Envoyer, modifier ou annuler une réservation :
  POST https://proclean-crm.vercel.app/api/partenaire/reservations
  { "logement": "<id du logement>", "reference": "ABC123",
    "arrivee": "2026-12-01", "depart": "2026-12-05", "annulee": false }

Le ménage du jour du départ est créé, déplacé ou annulé.`}</pre>
          </details>
        </div>
      )}
      {!profile && <a href="/connexion?choisir=1" className="mt-6 block text-center text-[14px] font-bold text-[var(--a-mute)]">Changer d&apos;espace ou me déconnecter</a>}
      <p className="px-2 pt-8 text-center text-xs text-[var(--a-mute)]">Ce lien est privé : il donne accès à vos logements et à vos consignes d&apos;accès. Ne le partagez pas.{profile ? " Espace propulsé par ProClean Empire." : ""}</p>
    </>
  );
}
