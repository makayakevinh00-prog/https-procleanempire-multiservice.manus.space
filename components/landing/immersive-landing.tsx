import "./landing.css";
import Image from "next/image";
import Link from "next/link";
import { QuoteForm } from "@/components/forms/quote-form";
import { BeforeAfter } from "@/components/landing/before-after";
import { CallbackSection } from "@/components/landing/callback-section";
import { PHOTOS, type Photo } from "@/components/landing/photos";
import { PresenceMap } from "@/components/landing/presence-map";
import { Cta, FOCUS, H2, LINK } from "@/components/landing/ui";
import { partners, premiumReviewsData } from "@/lib/content/phase1";
import { siteConfig } from "@/lib/site";

const WRAP = "mx-auto max-w-[1400px] px-6 py-16 md:px-12 md:py-24";
const TEXT = "text-lg leading-relaxed text-[#475467]";
const A = "font-semibold text-[#1559bd] underline decoration-[#1559bd]/30 underline-offset-4 transition-colors hover:decoration-[#1559bd]";

/** Les métiers sont mélangés : l'accueil ne doit pas donner l'impression de ne faire que de l'Airbnb. */
const trades: { name: string; text: string; href: string; photo: Photo }[] = [
  { name: "Bureaux", text: "Postes, salles de pause, sanitaires et sols, en dehors de vos heures.", href: "/nettoyage-bureaux", photo: PHOTOS.bureau },
  { name: "Boutiques", text: "Vitrines, présentoirs et accueil, avant l'ouverture.", href: "/nettoyage-commerces", photo: PHOTOS.boutique },
  { name: "Logements Airbnb à Paris", text: "Entre 11 h et 14 h, entre deux voyageurs.", href: "/menage-airbnb", photo: PHOTOS.chambre },
  { name: "Véhicules", text: "Sièges, tapis et habitacle, voitures et utilitaires.", href: "/nettoyage-automobile", photo: PHOTOS.vehicule }
];

const guarantees = [
  { title: "Essai gratuit", text: "Montrez-nous votre pire tache. Nous la traitons, vous jugez." },
  { title: "Garantie 48 h", text: "Une zone mal faite\u00a0? Nous repassons sans frais." },
  { title: "Sans engagement", text: "Le premier mois est payé, et vous pouvez arrêter à la fin." }
];

const faq = [
  {
    q: "Comment se passe l'essai gratuit\u00a0?",
    a: "Vous nous montrez la tache ou la zone qui vous gêne le plus. Nous la traitons sans frais, et vous jugez avant de décider."
  },
  {
    q: "Intervenez-vous le week-end et les jours fériés\u00a0?",
    a: "Oui. Pour un logement Airbnb, le ménage suit vos réservations, quel que soit le jour. Pour des locaux, nous calons les passages tôt le matin, en soirée ou le week-end."
  },
  { q: "Fournissez-vous les produits et le matériel\u00a0?", a: "Oui, nous venons avec nos produits et notre matériel professionnels." },
  { q: "Comment se passe la remise des clés\u00a0?", a: "Boîte à clés, digicode ou remise en main propre : nous nous adaptons à votre organisation." },
  { q: "Sous quel délai répondez-vous\u00a0?", a: siteConfig.promise }
];

// Trois avis publics qui parlent de l'équipe et du résultat.
const reviews = premiumReviewsData.textReviews.filter((review) => ["concierg-air", "jordan-germany", "sam-mel"].includes(review.id));

function Stars() {
  return (
    <span className="flex gap-0.5 text-[#f59e0b]" aria-hidden>
      {[0, 1, 2, 3, 4].map((star) => (
        <svg key={star} viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
          <path d="M12 2.5l2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17.6l-5.9 3.1 1.2-6.6L2.5 9.5l6.6-.9L12 2.5z" />
        </svg>
      ))}
    </span>
  );
}

/** Accueil : fond clair, vraies photos d'intervention, phrases courtes (charte PCE). */
export function ImmersiveLanding() {
  return (
    <div className="bg-white text-ink">
      {/* OUVERTURE */}
      <section className="bg-[#f0f4fc]">
        <div className="mx-auto grid max-w-[1400px] grid-cols-[minmax(0,1fr)] items-center gap-10 px-6 pb-14 pt-10 md:px-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-16 lg:py-20">
          <div>
            <h1 className="lp-serif text-[2.9rem] leading-[1.02] [text-wrap:balance] sm:text-6xl xl:text-7xl">
              Des locaux <em>propres</em>, chaque semaine.
            </h1>
            <p className={`mt-6 max-w-xl ${TEXT} sm:text-xl`}>
              PCE Facility Service, entreprise de nettoyage à Pontoise. Bureaux, boutiques, logements et véhicules, dans le Val-d&apos;Oise et à Paris.
            </p>
            <div className="mt-9 flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-8">
              <Cta href="#devis">Demander un devis</Cta>
              <Link href="#garanties" className={`${LINK} self-start text-[#1e3a6e] focus-visible:outline-[#1d6fe0] sm:self-auto`}>
                Voir l&apos;essai gratuit
              </Link>
            </div>
            <a href={siteConfig.googleReviewsUrl} target="_blank" rel="noreferrer" className={`mt-8 inline-flex min-h-11 items-center gap-3 text-base font-semibold text-[#101828] ${FOCUS} focus-visible:outline-[#1d6fe0]`}>
              <Stars />
              {siteConfig.googleRating.value}/5 sur {siteConfig.googleRating.count} avis Google
            </a>
          </div>
          <div className="relative aspect-[4/3] overflow-hidden rounded-[28px]">
            <Image src={PHOTOS.equipe.src} alt={PHOTOS.equipe.alt} fill priority sizes="(min-width: 1400px) 680px, (min-width: 1024px) 50vw, 100vw" className="object-cover" />
          </div>
        </div>
      </section>

      {/* MÉTIERS */}
      <section className={WRAP} aria-labelledby="lp-metiers">
        <h2 id="lp-metiers" className={H2}>
          Ce que nous <em>nettoyons.</em>
        </h2>
        <ul className="mt-10 grid gap-x-6 gap-y-10 sm:grid-cols-2 md:mt-12">
          {trades.map((trade) => (
            <li key={trade.href}>
              <Link href={trade.href} className={`group block rounded-[28px] ${FOCUS} focus-visible:outline-[#1d6fe0]`}>
                <span className="relative block aspect-[4/3] overflow-hidden rounded-[28px] bg-[#dbe6fc]">
                  <Image src={trade.photo.src} alt={trade.photo.alt} fill sizes="(min-width: 1400px) 640px, (min-width: 640px) 50vw, 100vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none" style={{ objectPosition: trade.photo.position }} />
                </span>
                <span className="mt-5 block text-2xl font-bold tracking-tight text-ink group-hover:text-[#1559bd]">{trade.name}</span>
                <span className={`mt-1 block ${TEXT}`}>{trade.text}</span>
              </Link>
            </li>
          ))}
        </ul>
        {partners.length ? (
          <p className={`mt-14 border-t border-[#dbe6fc] pt-8 ${TEXT}`}>
            Ils nous font confiance : <strong className="font-semibold text-ink">{partners.map((partner) => partner.name).join(", ")}</strong>.
          </p>
        ) : null}
      </section>

      {/* AVANT / APRÈS ET GARANTIES */}
      <section id="garanties" className="scroll-mt-16 bg-[#f7f9fd]" aria-labelledby="lp-tache">
        <div className={`${WRAP} grid gap-12 lg:grid-cols-2 lg:items-center lg:gap-16`}>
          <BeforeAfter />
          <div>
            <h2 id="lp-tache" className={H2}>
              Montrez-nous votre <em>pire tache.</em>
            </h2>
            <dl className="mt-8">
              {guarantees.map((item) => (
                <div key={item.title} className="border-t border-[#1e3a6e]/15 py-5">
                  <dt className="text-xl font-bold tracking-tight text-[#1e3a6e]">{item.title}</dt>
                  <dd className={`mt-1 ${TEXT}`}>{item.text}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 flex">
              <Cta href="#devis">Demander mon essai gratuit</Cta>
            </div>
          </div>
        </div>
      </section>

      {/* AVIS */}
      <section className={WRAP} aria-labelledby="lp-avis">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h2 id="lp-avis" className={H2}>
            {siteConfig.googleRating.value}/5 sur <em>Google.</em>
          </h2>
          <a href={siteConfig.googleReviewsUrl} target="_blank" rel="noreferrer" className={`${LINK} text-[#1e3a6e] focus-visible:outline-[#1d6fe0]`}>
            Laisser un avis
          </a>
        </div>
        <ul className="mt-10 grid gap-10 md:grid-cols-3 md:gap-8">
          {reviews.map((review) => (
            <li key={review.id}>
              <Stars />
              <blockquote className="mt-4 text-lg leading-relaxed text-ink">« {review.text} »</blockquote>
              <p className="mt-3 text-base font-semibold text-[#667085]">{review.name}</p>
            </li>
          ))}
        </ul>
      </section>

      <PresenceMap />

      {/* DEVIS */}
      <section id="devis" className="scroll-mt-16" aria-labelledby="lp-devis">
        <div className={`${WRAP} grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:gap-16`}>
          <div>
            <h2 id="lp-devis" className={H2}>
              Votre devis <em>sous 24 h.</em>
            </h2>
            <p className={`mt-6 ${TEXT}`}>Décrivez vos locaux en deux minutes. Nous venons les voir gratuitement, puis vous recevez un prix fixe.</p>
          </div>
          <QuoteForm />
        </div>
      </section>

      <CallbackSection />

      {/* PRÉSENTATION ET QUESTIONS */}
      <section aria-labelledby="entreprise-nettoyage">
        <div className={`${WRAP} grid gap-14 lg:grid-cols-2 lg:gap-16`}>
          <div>
            <h2 id="entreprise-nettoyage" className={H2}>
              Votre entreprise de nettoyage dans le Val-d&apos;Oise et à Paris
            </h2>
            <div className={`mt-8 space-y-5 ${TEXT}`}>
              <p>
                Nous sommes installés à Pontoise. Nous entretenons les bureaux, les commerces, les halls d&apos;immeuble et les logements en location courte durée, avec un seul interlocuteur, du devis au suivi des passages.
              </p>
              <p>
                Pour les professionnels, nous assurons le <Link href="/nettoyage-bureaux" className={A}>nettoyage de bureaux et de commerces</Link> à la fréquence de votre choix, l&apos;<Link href="/nettoyage-vitrerie" className={A}>entretien des vitres</Link> et la <Link href="/remise-en-etat" className={A}>remise en état</Link> <Link href="/apres-chantier" className={A}>après travaux</Link>. Nous travaillons aussi pour les <Link href="/nettoyage-restaurants" className={A}>restaurants</Link>, les <Link href="/nettoyage-hotels" className={A}>hôtels</Link> et la <Link href="/conciergerie-entreprise" className={A}>conciergerie d&apos;entreprise</Link>.
              </p>
              <p>
                Pour les conciergeries et les propriétaires, notre <Link href="/menage-airbnb" className={A}>ménage Airbnb</Link> prépare le logement entre deux voyageurs : lits, salle de bain, cuisine, sols, linge et contrôle final.
              </p>
              <p>
                Nous intervenons à <Link href="/nettoyage-pontoise" className={A}>Pontoise</Link>, à <Link href="/entreprise-de-nettoyage-cergy" className={A}>Cergy</Link> et dans toute l&apos;agglomération, à <Link href="/nettoyage-saint-ouen" className={A}>Saint-Ouen</Link>, en <Link href="/entreprise-de-nettoyage-seine-saint-denis" className={A}>Seine-Saint-Denis</Link> et à <Link href="/nettoyage-paris" className={A}>Paris</Link>. <Link href="/zones-intervention" className={A}>Voir toutes les zones</Link>.
              </p>
            </div>
          </div>
          <div>
            <h2 id="lp-faq" className={H2}>
              Vos <em>questions.</em>
            </h2>
            <div className="mt-8 border-b border-[#1e3a6e]/15">
              {faq.map((item) => (
                <details key={item.q} className="group border-t border-[#1e3a6e]/15">
                  <summary className={`flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 py-4 text-lg font-semibold text-ink [&::-webkit-details-marker]:hidden ${FOCUS} focus-visible:outline-[#1d6fe0]`}>
                    {item.q}
                    <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0 text-[#1d6fe0] transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                  </summary>
                  <p className={`pb-6 ${TEXT}`}>{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
