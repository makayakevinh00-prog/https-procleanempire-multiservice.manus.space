import { Reveal } from "@/components/home/reveal";
import { SwingIn, Tilt } from "@/components/landing/tilt";
import { FOCUS, H2, LABEL, PAPER } from "@/components/landing/ui";

/* Les 3 offres du flyer PCE. Aucun prix sur le site : le prix fixe est donné après la visite. */
const offers = [
  {
    name: "Essentiel",
    tagline: "Propre à chaque passage.",
    rhythm: "1 ou 2 passages par semaine",
    items: ["Sols et poussière", "Sanitaires et cuisine", "Poubelles", "Photos avant / après au démarrage"],
    fit: "Pour l'entretien courant, au plus juste."
  },
  {
    name: "Sols Nets",
    tagline: "Vos taches difficiles enfin sous contrôle.",
    rhythm: "1 ou 2 passages par semaine",
    items: [
      "Tout l'Essentiel",
      "Graisse et traces de gomme suivies",
      "Portes vitrées sans traces",
      "Tous les 3 mois : remise en état et vitres accessibles",
      "Offert : grand nettoyage de votre pire zone au démarrage",
      "Chaque mois : un bilan photo"
    ],
    fit: "Pour des sols exposés : atelier, commerce, accueil.",
    featured: true
  },
  {
    name: "Premium",
    tagline: "Vous ne vous occupez plus de rien.",
    rhythm: "À partir de 3 passages par semaine",
    items: [
      "Tout Sols Nets, bonus compris",
      "Photos à chaque passage",
      "Consommables suivis et réapprovisionnés*",
      "Un seul contact",
      "Une intervention urgente par mois, sous 24 h ouvrées",
      "Pose de vos décorations de saison*"
    ],
    fit: "Pour les sites très fréquentés qui veulent tout déléguer."
  }
];

const guarantees = [
  { title: "Essai gratuit", text: "Sur votre pire tache. Vous jugez avant de décider." },
  { title: "Garantie 48 h", text: "Une zone mal faite ? Nous repassons sans frais." },
  { title: "Sans engagement", text: "Le premier mois : vous pouvez arrêter à la fin." }
];

/** Le constat : la situation d'aujourd'hui face à celle avec PCE. */
export function PceContrast() {
  return (
    <div className="mt-16 grid gap-5 md:grid-cols-2">
      <SwingIn from="left">
        <div className="w-full rounded-[1.25rem] border border-slate-200 bg-white p-8">
        <p className={`${LABEL} text-[#667085]`}>Aujourd&apos;hui</p>
        <p className="mt-4 text-xl leading-relaxed text-[#475467]">
          Taches de graisse, traces de gomme, poussière qui revient. Vos clients le voient, vos équipes aussi.
        </p>
      </div>
      </SwingIn>
      <SwingIn from="right">
        <div className="w-full rounded-[1.25rem] bg-[#1e3a6e] p-8 text-white">
        <p className={`${LABEL} text-[#8fbcff]`}>Avec PCE</p>
        <p className="mt-4 text-xl font-semibold leading-relaxed">
          Des locaux nets, suivis zone par zone, dont vous êtes fier quand quelqu&apos;un entre.
        </p>
      </div>
      </SwingIn>
    </div>
  );
}

export function PceOffers() {
  return (
    <section id="offres" className="scroll-mt-16 overflow-x-clip bg-white" aria-labelledby="lp-offres">
      <div className="mx-auto max-w-[1400px] px-6 py-24 md:px-12 md:py-36">
        <Reveal>
          <p className={`${LABEL} text-[#667085]`}>Bureaux, commerces, ateliers</p>
          <h2 id="lp-offres" className={`${H2} mt-6`}>
            Nos 3 offres. <em>Un prix fixe par mois.</em>
          </h2>
          <p className="mt-8 max-w-2xl text-lg leading-relaxed text-[#475467] sm:text-xl">
            Vous choisissez le niveau de tranquillité. Nous donnons le prix après une visite gratuite de vos locaux.
          </p>
        </Reveal>

        <ul className="mt-16 grid gap-6 lg:grid-cols-3">
          {offers.map((offer) => (
            <li key={offer.name} className="flex">
              <SwingIn className="flex w-full">
              <Tilt className={`flex flex-1 flex-col rounded-[1.25rem] p-8 transition-shadow duration-300 hover:shadow-[0_40px_60px_-30px_rgba(30,58,110,0.45)] ${offer.featured ? "border-2 border-[#1d6fe0] bg-[#f0f4fc]" : "border border-[#dbe6fc] bg-[#f7f9fd]"}`}>
              <h3 className="flex flex-wrap items-center justify-between gap-3 text-3xl font-extrabold tracking-tight text-[#1e3a6e]">
                {offer.name}
                {offer.featured ? <span className="rounded-full bg-[#1e3a6e] px-3 py-1 text-xs font-semibold tracking-normal text-white">Recommandée</span> : null}
              </h3>
              <p className="mt-3 text-lg font-semibold text-ink">{offer.tagline}</p>
              <p className="mt-1 text-sm text-[#475467]">{offer.rhythm}</p>
              <ul className="mt-7 space-y-3 border-t border-[#dbe6fc] pt-7">
                {offer.items.map((item) => (
                  <li key={item} className="flex gap-3 text-base leading-relaxed text-[#475467]">
                    <svg aria-hidden viewBox="0 0 24 24" className="mt-1 h-4 w-4 shrink-0 text-[#1d6fe0]" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20 6L9 17l-5-5" />
                    </svg>
                    {item}
                  </li>
                ))}
              </ul>
              <p className="mt-auto pt-8 text-sm text-[#475467]">{offer.fit}</p>
              <a
                href="#devis"
                className={`mt-5 inline-flex min-h-12 items-center justify-center rounded-full px-5 text-base font-semibold transition-colors duration-200 ${FOCUS} focus-visible:outline-[#1d6fe0] ${offer.featured ? "bg-[#1e3a6e] text-white hover:bg-[#17305c]" : "border border-[#1e3a6e] text-[#1e3a6e] hover:bg-white"}`}
              >
                Demander l&apos;essai gratuit<span className="sr-only"> (offre {offer.name})</span>
              </a>
              </Tilt>
            </SwingIn>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-sm text-[#475467]">* Facturés à part.</p>
      </div>
    </section>
  );
}

export function PceGuarantees() {
  return (
    <section className={PAPER} aria-labelledby="lp-risque">
      <div className="mx-auto max-w-[1400px] px-6 py-24 md:px-12 md:py-32">
        <Reveal>
          <h2 id="lp-risque" className={H2}>
            Le risque est pour nous, <em>pas pour vous.</em>
          </h2>
        </Reveal>
        <ol className="mt-14 grid gap-6 md:grid-cols-3">
          {guarantees.map((item, index) => (
            <Reveal as="li" key={item.title} delay={index * 0.08} className="rounded-[1.25rem] border border-[#dbe6fc] bg-white p-8">
              <span aria-hidden className="text-4xl font-extrabold text-[#1d6fe0]">{index + 1}</span>
              <h3 className="mt-5 text-2xl font-semibold tracking-tight text-ink">{item.title}</h3>
              <p className="mt-2 text-lg leading-relaxed text-[#475467]">{item.text}</p>
            </Reveal>
          ))}
        </ol>
        <p className="mt-8 text-lg font-semibold text-[#1e3a6e]">Nous prenons 2 nouveaux sites par mois seulement, pour garder la qualité.</p>
      </div>
    </section>
  );
}
