import Link from "next/link";
import { LogOut } from "lucide-react";
import { Remember } from "@/components/nettoyeur/live";
import { DOCK, VIEW_ICONS } from "@/components/partenaire/views";
import { cn } from "@/lib/utils";

/** Barre du bas, sur téléphone et dans l'application. */
export function PartnerDock({ token, views, view }: { token: string; views: readonly (readonly [string, string])[]; view: string }) {
  const tabs = [...DOCK.filter(([k]) => views.some(([v]) => v === k)), ["plus", "Plus"] as [string, string]];
  const on = tabs.some(([k]) => k === view) ? view : "plus";
  return (
    <nav aria-label="Navigation" className="fixed inset-x-0 bottom-0 z-30 px-3 pb-[calc(0.6rem+env(safe-area-inset-bottom))] md:hidden">
      <div className={cn("fx-glass mx-auto grid max-w-md gap-0.5 rounded-[30px] border border-[var(--a-line)] bg-white p-1.5 shadow-[0_12px_36px_rgba(16,24,40,0.16)]", tabs.length === 5 ? "grid-cols-5" : "grid-cols-3")}>
        {tabs.map(([k, label]) => { const Icon = VIEW_ICONS[k]!; return (
          <Link key={k} href={`/partenaire/${token}?v=${k}`} aria-current={on === k ? "page" : undefined} className={cn("fx-press relative flex flex-col items-center gap-0.5 rounded-3xl py-2 text-[11px] font-bold", on === k ? "bg-[var(--a-soft)] text-[var(--a-pri)]" : "text-[var(--a-mute)]")}>
            <Icon className="h-6 w-6" strokeWidth={on === k ? 2.4 : 1.8} />{label}
          </Link>); })}
      </div>
    </nav>
  );
}

/** #rrggbb → « H S% L% » (le format des couleurs du CRM). */
export function hexToHsl(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r!, g!, b!), min = Math.min(r!, g!, b!), l = (max + min) / 2, d = max - min;
  let h = 0, s = 0;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    h = max === r ? ((g! - b!) / d) % 6 : max === g ? (b! - r!) / d + 2 : (r! - g!) / d + 4;
    h = Math.round(h * 60 + (h < 0 ? 360 : 0));
  }
  return `${h} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

/**
 * Cadre de l'espace conciergerie / propriétaire : même allure que le CRM (menu à gauche, grand écran, cartes),
 * aux couleurs et au logo de la conciergerie. Sur téléphone et dans l'application : le nom en haut, les rubriques de tous les jours dans une barre en bas, le reste dans « Plus ».
 */
export function PartnerShell({ token, views, view, name, logo, primaryHex, kind, children }: { token: string; views: readonly (readonly [string, string])[]; view: string; name: string; logo: string | null; primaryHex: string; kind: "conciergerie" | "proprietaire"; children: React.ReactNode }) {
  const href = (v: string) => `/partenaire/${token}?v=${v}`;
  const hsl = hexToHsl(primaryHex);
  const mark = logo
    ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={logo} alt="" className="h-10 w-10 shrink-0 rounded-lg border border-border bg-white object-contain p-1" />
    : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary text-[17px] font-extrabold text-primary-foreground">{name.slice(0, 1).toUpperCase()}</span>;
  const brand = (
    <span className="flex items-center gap-3">{mark}<span className="min-w-0 leading-tight"><span className="block truncate text-[15px] font-semibold tracking-tight text-foreground">{name}</span><span className="block text-xs text-muted-foreground">{kind === "conciergerie" ? "Espace conciergerie" : "Espace propriétaire"}</span></span></span>
  );
  return (
    <div className="pce-app partner-crm min-h-screen" style={{ ["--primary" as string]: hsl, ["--ring" as string]: hsl }}>
      <style dangerouslySetInnerHTML={{ __html: `.partner-crm{--nav-w:248px;--a-bg:hsl(var(--background));--a-card:hsl(var(--card));--a-ink:hsl(var(--foreground));--a-mute:hsl(var(--muted-foreground));--a-line:hsl(var(--border));--a-pri:hsl(var(--primary));--a-soft:hsl(var(--primary)/.12);--a-ok:#0f7a4d;--a-okbg:#e6f1ea;--a-bad:#b42318;--a-badbg:#f6e4e1;--a-warn:#b54708;--a-warnbg:#f7ecdb}` }} />
      <Remember token={token} base="partenaire" />
      <div aria-hidden className="pce-ambient" />
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[var(--nav-w)] flex-col overflow-y-auto border-r border-border bg-white px-4 pb-5 pt-12 md:flex">
        <div className="mb-6 px-1">{brand}</div>
        <nav className="flex flex-col gap-1" aria-label="Rubriques">
          {views.map(([k, label]) => { const Icon = VIEW_ICONS[k]!, on = view === k; return (
            <Link key={k} href={href(k)} aria-current={on ? "page" : undefined} className={cn("pce-nav-link relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] transition-colors", on ? "bg-primary/10 font-semibold text-primary" : "text-secondary-foreground/80 hover:bg-secondary/70 hover:text-foreground")}>
              {on && <span className="absolute inset-y-2 -left-4 w-[3px] rounded-r bg-primary" aria-hidden />}
              <Icon className={cn("h-[19px] w-[19px] shrink-0", on ? "text-primary" : "opacity-80")} strokeWidth={on ? 2 : 1.8} />{label}
            </Link>); })}
        </nav>
        <div className="mt-auto flex flex-col gap-1 border-t border-border pt-3">
          <a href="/connexion?choisir=1" className="flex items-center gap-3 rounded-lg px-3 py-2 text-[14px] text-muted-foreground hover:bg-secondary/70 hover:text-foreground"><LogOut className="h-[18px] w-[18px]" strokeWidth={1.6} />Changer d&apos;espace</a>
          <p className="px-3 pt-2 text-[11px] text-muted-foreground">Propulsé par ProClean Empire</p>
        </div>
      </aside>
      <header className="sticky top-0 z-30 border-b border-border bg-white md:hidden">
        <div className="flex items-center justify-between px-4 py-2.5">{brand}<a href="/connexion?choisir=1" aria-label="Changer d'espace" className="p-2 text-muted-foreground"><LogOut className="h-5 w-5" strokeWidth={1.6} /></a></div>
      </header>
      <div className="md:ml-[var(--nav-w)]">
        <main className="mx-auto max-w-[1400px] px-4 pb-32 pt-6 md:px-10 md:pb-16 md:pt-10">{children}</main>
      </div>
      <PartnerDock token={token} views={views} view={view} />
    </div>
  );
}
