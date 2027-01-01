import Link from "next/link";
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
