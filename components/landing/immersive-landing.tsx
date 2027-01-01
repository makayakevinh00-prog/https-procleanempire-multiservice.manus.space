import "./landing.css";
import Link from "next/link";
import { QuoteForm } from "@/components/forms/quote-form";
import { BeforeAfter } from "@/components/landing/before-after";
import { CallbackSection } from "@/components/landing/callback-section";
import { PresenceMap } from "@/components/landing/presence-map";
import Image from "next/image";
import { Visite } from "@/components/landing/visite";
import { Cta, FOCUS, H2, LINK } from "@/components/landing/ui";
import { partners, premiumReviewsData } from "@/lib/content/phase1";
import { siteConfig } from "@/lib/site";

const WRAP = "mx-auto max-w-[1400px] px-6 py-16 md:px-12 md:py-24";
const TEXT = "text-lg leading-relaxed text-[#475467]";
const A = "font-semibold text-[#1559bd] underline decoration-[#1559bd]/30 underline-offset-4 transition-colors hover:decoration-[#1559bd]";

const guarantees = [
  { title: "Essai gratuit", text: "Une zone de vos locaux, traitée sans frais. Vous jugez avant de signer." },
  { title: "Garantie 48 h", text: "Une zone mal faite\u00a0? Nous repassons sans frais." },
  { title: "Sans engagement", text: "Le premier mois est facturé, puis vous restez libre d'arrêter." }
];

const E = "/media/photos/equipe";
const team = [
  { src: `${E}/autolaveuse.webp`, title: "Sols à l'autolaveuse", text: "Couloirs, halls, grandes surfaces.", alt: "Un intervenant en polo ProClean Empire conduit une autolaveuse dans un couloir", staged: true },
  { src: `${E}/avion.webp`, title: "Carrosserie d'avion", text: "Lustrée à la main, en hangar.", alt: "Un intervenant ganté lustre la dérive d'un avion léger" },
  { src: `${E}/miroir.webp`, title: "Miroirs et vitres", text: "Raclette et microfibre, sans trace.", alt: "Un intervenant en polo ProClean Empire nettoie un grand miroir à la raclette", staged: true },
  { src: `${E}/tapis.webp`, title: "Tapis et coffres", text: "Brossés à la machine, sur votre parking.", alt: "Un intervenant brosse un tapis de coffre à la brosse électrique" }
];

const faq = [
  {
    q: "Comment se passe l'essai gratuit\u00a0?",
    a: "Vous nous montrez la zone de vos locaux qui pose le plus de problèmes. Nous la traitons sans frais, et vous jugez avant de décider."
  },
  {
    q: "Intervenez-vous le week-end et les jours fériés\u00a0?",
    a: "Oui. Pour vos locaux, nous calons les passages tôt le matin, en soirée ou le week-end, hors de vos heures d'activité. Pour les locations gérées par une conciergerie, le ménage suit les réservations, quel que soit le jour."
  },
  { q: "Fournissez-vous les produits et le matériel\u00a0?", a: "Oui, nous venons avec nos produits et notre matériel professionnels." },
  { q: "Comment se passe la remise des clés\u00a0?", a: "Boîte à clés, digicode ou remise en main propre : nous nous adaptons à votre organisation." },
  { q: "Sous quel délai répondez-vous\u00a0?", a: siteConfig.promise }
];

// Trois avis publics qui parlent de l'équipe et du résultat.
const reviews = premiumReviewsData.textReviews.filter((review) => ["concierg-air", "jordan-germany", "victor-nicot"].includes(review.id));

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
      {/* OUVERTURE ET VISITE */}
      <Visite>
        <h1 className="lp-serif text-[2.1rem] leading-[1.02] [text-wrap:balance] sm:text-6xl">
          La propreté de votre <em>entreprise.</em>
        </h1>
        <p className="mt-3 text-[15px] leading-snug text-slate-200 sm:mt-6 sm:leading-relaxed sm:text-xl">
          Bureaux, commerces, copropriétés et conciergeries. À Pontoise, dans le Val-d&apos;Oise et à Paris.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-x-7 gap-y-1 sm:mt-9 sm:gap-y-3">
          <Cta light href="#rappel">Être rappelé</Cta>
          <a href="#devis" className={`${LINK} text-white focus-visible:outline-white`}>
            Demander un devis
          </a>
        </div>
      </Visite>

      {/* L'ÉQUIPE AU TRAVAIL */}
      <section className={WRAP} aria-labelledby="lp-equipe">
        <h2 id="lp-equipe" className={H2}>
          En tenue, et <em>au travail.</em>
        </h2>
        <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:mt-14 lg:grid-cols-4">
          {team.map((photo) => (
            <li key={photo.src}>
              <div className="relative aspect-[3/4] overflow-hidden rounded-[20px] bg-[#dbe6fc] sm:rounded-[28px]">
                <Image src={photo.src} alt={photo.alt} fill sizes="(min-width: 1024px) 320px, 50vw" className="object-cover" />
                {photo.staged ? (
                  <span className="absolute bottom-3 left-3 rounded-full bg-[#0b1730]/80 px-3 py-1 text-xs text-white">Image d&apos;illustration</span>
                ) : null}
              </div>
              <h3 className="mt-4 text-lg font-bold leading-snug tracking-tight sm:text-2xl">{photo.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-[#475467] sm:text-lg">{photo.text}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* AVANT / APRÈS ET GARANTIES */}
      <section id="garanties" className="scroll-mt-16 bg-[#f7f9fd]" aria-labelledby="lp-tache">
        <div className={`${WRAP} grid gap-12 lg:grid-cols-2 lg:items-center lg:gap-16`}>
          <BeforeAfter />
          <div>
            <h2 id="lp-tache" className={H2}>
              Testez-nous sur <em>votre site.</em>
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
              <Cta href="#devis">Demander un essai sur site</Cta>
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
        {partners.length ? (
          <p className={`mt-14 border-t border-[#dbe6fc] pt-8 ${TEXT}`}>
            Ils nous font confiance : <strong className="font-semibold text-ink">{partners.map((partner) => partner.name).join(", ")}</strong>.
          </p>
        ) : null}
      </section>

      <PresenceMap />

      <CallbackSection />

      {/* DEVIS */}
      <section id="devis" className="scroll-mt-16" aria-labelledby="lp-devis">
        <div className={`${WRAP} grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:gap-16`}>
          <div>
            <h2 id="lp-devis" className={H2}>
              Votre devis <em>sous 24 h.</em>
            </h2>
            <p className={`mt-6 ${TEXT}`}>Décrivez vos locaux en deux minutes. Nous venons les voir gratuitement, puis vous recevez un prix fixe.</p>
            <ol className="mt-8 hidden border-b border-[#1e3a6e]/15 lg:block">
              {["Vous décrivez vos locaux.", "Nous venons les voir, gratuitement.", "Vous recevez un prix fixe."].map((step, index) => (
                <li key={step} className="flex items-baseline gap-5 border-t border-[#1e3a6e]/15 py-4 text-lg">
                  <span aria-hidden className="text-2xl font-extrabold text-[#1d6fe0]">{index + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
          </div>
          <QuoteForm />
        </div>
      </section>

      {/* PRÉSENTATION ET QUESTIONS */}
      <section aria-labelledby="entreprise-nettoyage">
        <div className={`${WRAP} grid gap-14 lg:grid-cols-2 lg:gap-16`}>
          <div>
            <h2 id="entreprise-nettoyage" className={H2}>
              Votre entreprise de nettoyage dans le Val-d&apos;Oise et à Paris
            </h2>
            <div className={`mt-8 space-y-5 ${TEXT}`}>
              <p>
                Nous sommes installés à Pontoise. Nous entretenons les bureaux, les commerces, les halls d&apos;immeuble et les parcs de logements en location courte durée, avec un seul interlocuteur, du devis au suivi des passages.
              </p>
              <p>
                Pour les entreprises, nous assurons le <Link href="/nettoyage-bureaux" className={A}>nettoyage de bureaux et de commerces</Link> à la fréquence de votre choix, l&apos;<Link href="/nettoyage-vitrerie" className={A}>entretien des vitres</Link> et la <Link href="/remise-en-etat" className={A}>remise en état</Link> <Link href="/apres-chantier" className={A}>après travaux</Link>. Nous travaillons aussi pour les <Link href="/nettoyage-restaurants" className={A}>restaurants</Link>, les <Link href="/nettoyage-hotels" className={A}>hôtels</Link> et la <Link href="/conciergerie-entreprise" className={A}>conciergerie d&apos;entreprise</Link>.
              </p>
              <p>
                Pour les conciergeries et les bailleurs, notre <Link href="/menage-airbnb" className={A}>ménage Airbnb</Link> prépare chaque logement de votre parc entre deux voyageurs : lits, salle de bain, cuisine, sols, linge et contrôle final.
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
