"use client";

import { usePathname } from "next/navigation";
import { Tabs } from "@/components/ui/tabs";
import { SECTIONS_NAV, activeTab, sectionOfPath, visibleTabs } from "@/lib/nav-sections";
import { Seg } from "@/components/crm/home-kit";
import { pathAllowed, type Perms } from "@/lib/team";

/** Onglets de la rubrique en cours : les anciennes pages du menu, rangées au même endroit. N'apparaît pas pour les rubriques à une seule page. */
export function SectionTabs({ counts = {}, perms = null }: { counts?: Record<string, number>; perms?: Perms | null }) {
  const path = usePathname();
  const section = sectionOfPath(path);
  if (!section) return null;
  const tabs = visibleTabs(section.tabs, (href) => !perms || (href !== "/" && pathAllowed(perms, href)));
  const active = activeTab(path, tabs);
  const views = active?.views ?? [];
  const view = activeTab(path, views);
  if (tabs.length < 2 && views.length < 2) return null;
  return (
    <>
      {tabs.length > 1 && <Tabs items={tabs.map((t) => ({ href: t.href, label: t.label, count: counts[t.href] ? counts[t.href] : undefined, active: active?.href === t.href }))} />}
      {views.length > 1 && <div className="mb-4"><Seg items={views.map((v) => ({ href: v.href, label: v.label, count: counts[v.href] ? counts[v.href] : undefined, active: view?.href === v.href }))} /></div>}
    </>
  );
}

export { SECTIONS_NAV };
