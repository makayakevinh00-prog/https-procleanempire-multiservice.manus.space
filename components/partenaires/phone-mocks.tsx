import { ReactNode } from "react";

/* Écrans illustratifs dessinés en code : aucun chiffre ni nom réel. */

function Phone({ label, children }: { label: string; children: ReactNode }) {
  return (
    <figure className="mx-auto w-full max-w-[270px] lg:mx-0">
      <div
        aria-hidden
        className="rounded-[2.4rem] border border-[#101828]/10 bg-[#101828] p-2.5 shadow-[0_40px_70px_-30px_rgba(16,24,40,0.45)]"
      >
        <div className="relative aspect-[9/18.5] overflow-hidden rounded-[1.9rem] bg-[#f7f9fd] text-[#101828]">
          <div className="mx-auto mt-2 h-1.5 w-16 rounded-full bg-[#101828]/15" />
          <div className="px-4 pb-4 pt-3">{children}</div>
        </div>
      </div>
      <figcaption className="mt-3 text-center text-xs text-[#667085] lg:text-left">
        {label} · écran illustratif
      </figcaption>
    </figure>
  );
}

const Pill = ({ children, tone = "bg-[#dbe6fc] text-[#1e3a6e]" }: { children: ReactNode; tone?: string }) => (
  <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${tone}`}>{children}</span>
);

export function ConciergerieMock() {
  const rows = [
    ["Studio Marais", "Départ 11h", "À planifier", "bg-[#fde8c8] text-[#8a4b00]"],
    ["T2 Montmartre", "Arrivée 16h", "Planifié", "bg-[#d6f1df] text-[#1c6b3a]"],
    ["Loft Bastille", "Départ 10h", "En cours", "bg-[#dbe6fc] text-[#1e3a6e]"],
  ];
  return (
    <Phone label="Tableau de bord conciergerie">
      <p className="text-[11px] font-semibold text-[#667085]">Votre conciergerie</p>
      <p className="lp-serif mt-0.5 text-xl">Cette semaine</p>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        {[["8", "ménages"], ["2", "à traiter"], ["92 %", "occupation"]].map(([n, l]) => (
          <div key={l} className="rounded-xl bg-white p-2 shadow-sm">
            <p className="text-base font-bold">{n}</p>
            <p className="text-[9px] text-[#667085]">{l}</p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-[10px] font-semibold uppercase tracking-wider text-[#667085]">Planning</p>
      <ul className="mt-2 space-y-2">
        {rows.map(([n, t, s, tone]) => (
          <li key={n} className="flex items-center justify-between rounded-xl bg-white p-2.5 shadow-sm">
            <span>
              <span className="block text-[11px] font-semibold">{n}</span>
              <span className="block text-[10px] text-[#667085]">{t}</span>
            </span>
            <Pill tone={tone}>{s}</Pill>
          </li>
        ))}
      </ul>
      <div className="mt-3 rounded-xl bg-[#1e3a6e] p-2.5 text-center text-[11px] font-semibold text-white">
        Synchroniser un calendrier
      </div>
    </Phone>
  );
}

export function ProprietaireMock() {
  return (
    <Phone label="Suivi propriétaire">
      <p className="text-[11px] font-semibold text-[#667085]">Votre logement</p>
      <p className="lp-serif mt-0.5 text-xl">Ménage en cours</p>
      <div className="relative mt-3 h-28 overflow-hidden rounded-xl bg-[#dbe6fc]">
        <svg viewBox="0 0 200 110" className="h-full w-full" fill="none">
          <path d="M0 80C40 60 60 95 100 70S160 40 200 55" stroke="#fff" strokeWidth="10" />
          <path d="M20 30C60 50 90 20 130 40S180 90 200 85" stroke="#fff" strokeWidth="6" />
          <path d="M30 88C60 75 80 72 120 56" stroke="#1d6fe0" strokeWidth="3" strokeDasharray="5 5" />
          <circle cx="30" cy="88" r="6" fill="#1d6fe0" />
          <circle cx="120" cy="56" r="7" fill="#1e3a6e" />
        </svg>
      </div>
      <ol className="mt-4 space-y-2.5">
        {[["En route", true], ["Arrivé", true], ["Ménage en cours", true], ["Logement prêt", false]].map(([l, d]) => (
          <li key={String(l)} className="flex items-center gap-2.5 text-[11px]">
            <span className={`flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold ${d ? "bg-[#1d6fe0] text-white" : "border border-[#101828]/20 text-transparent"}`}>✓</span>
            <span className={d ? "font-semibold" : "text-[#667085]"}>{String(l)}</span>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-[10px] font-semibold uppercase tracking-wider text-[#667085]">À venir</p>
      <div className="mt-2 rounded-xl bg-white p-2.5 text-[11px] shadow-sm">
        <span className="font-semibold">Jeudi</span> · départ 11h
      </div>
    </Phone>
  );
}

export function NettoyeurMock() {
  return (
    <Phone label="Demande de ménage">
      <p className="text-[11px] font-semibold text-[#667085]">Vous êtes en ligne</p>
      <p className="lp-serif mt-0.5 text-xl">Nouvelle demande</p>
      <div className="mt-3 rounded-2xl bg-white p-3 shadow-sm">
        <p className="text-[12px] font-semibold">Ménage Airbnb · T2</p>
        <p className="mt-0.5 text-[10px] text-[#667085]">à 3 km · 11h – 14h · environ 2 h</p>
        <p className="mt-3 text-3xl font-bold tracking-tight">45 €</p>
        <p className="text-[10px] text-[#667085]">pour vous</p>
        <div className="mt-3 grid grid-cols-2 gap-2 text-center text-[11px] font-semibold">
          <span className="rounded-full border border-[#101828]/15 py-2">Passer</span>
          <span className="rounded-full bg-[#1e3a6e] py-2 text-white">J&apos;accepte</span>
        </div>
      </div>
      <p className="mt-4 text-[10px] font-semibold uppercase tracking-wider text-[#667085]">Autour de vous</p>
      <ul className="mt-2 space-y-2">
        {[["Forte demande", "bg-[#fde8c8] text-[#8a4b00]"], ["Demande", "bg-[#dbe6fc] text-[#1e3a6e]"]].map(([l, t], i) => (
          <li key={l} className="flex items-center justify-between rounded-xl bg-white p-2.5 text-[11px] shadow-sm">
            <span className="font-semibold">{i === 0 ? "Zone proche" : "Zone voisine"}</span>
            <Pill tone={t}>{l}</Pill>
          </li>
        ))}
      </ul>
    </Phone>
  );
}
