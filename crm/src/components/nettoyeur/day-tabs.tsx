"use client";

import { useState, type ReactNode } from "react";

export type DayTab = { key: string; label: string; count: number; content: ReactNode };

/** Onglets « Aujourd'hui / Demain / Plus tard » : le contenu est préparé côté serveur, seul l'onglet visible change. */
export function DayTabs({ tabs }: { tabs: DayTab[] }) {
  const firstWithJobs = tabs.find((t) => t.count > 0)?.key ?? tabs[0]?.key;
  const [active, setActive] = useState(firstWithJobs);
  const cur = tabs.find((t) => t.key === active) ?? tabs[0];
  return (
    <div>
      <div role="tablist" className="mb-3 grid grid-cols-3 gap-1 rounded-2xl bg-[var(--a-card)] p-1">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={t.key === cur?.key}
            onClick={() => setActive(t.key)}
            className={`h-11 rounded-xl text-[14px] font-extrabold transition-colors ${t.key === cur?.key ? "bg-[var(--a-pri)] text-white" : "text-[var(--a-mute)]"}`}
          >
            {t.label}
            {t.count > 0 && <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[11px] ${t.key === cur?.key ? "bg-white/25" : "bg-[var(--a-soft)] text-[var(--a-pri)]"}`}>{t.count}</span>}
          </button>
        ))}
      </div>
      <div role="tabpanel">{cur?.content}</div>
    </div>
  );
}
