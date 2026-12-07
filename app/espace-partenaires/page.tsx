import "@/components/landing/landing.css";
import { ReactNode } from "react";
import { Reveal } from "@/components/home/reveal";
import {
  ConciergerieMock,
  NettoyeurMock,
  ProprietaireMock,
} from "@/components/partenaires/phone-mocks";
import { FadeIn, LineRise } from "@/components/landing/motion";
import {
  Cta,
  FOCUS,
  H2,
  LABEL,
  LINK,
  NAVY,
  PAPER,
  SOFT,
} from "@/components/landing/ui";
import { buildMetadata, siteConfig } from "@/lib/site";

export const metadata = buildMetadata({
  title: "Espace partenaires : conciergeries, propriétaires, sociétés de nettoyage",
  description:
    "ProClean met en relation les conciergeries et les propriétaires de logements en location courte durée avec des nettoyeurs vérifiés : calendriers synchronisés, ménages planifiés, suivi en direct.",
  path: "/espace-partenaires",
});

const CRM = "https://proclean-crm.vercel.app";
const SIGNUP = `${CRM}/partenaire/inscription`;

type Audience = {
  index: string;
  label: string;
  title: ReactNode;
  lead: string;
  points: Array<{ title: string; text: string }>;
  cta: { label: string; href: string };
  link?: { label: string; href: string };
  tone: string;
  mock: ReactNode;
};

const audiences: Audience[] = [
  {
    index: "01",
    label: "Conciergeries",
    title: (
      <>
        Votre logiciel, <em>à votre nom.</em>
      </>
    ),
    lead: "Un espace de gestion à vos couleurs et à votre logo, pour piloter les ménages de tous vos logements sans tableur ni messages dispersés.",
    points: [
      {
        title: "Vos calendriers, synchronisés",
        text: "Airbnb, Abritel et Booking se connectent par lien iCal. Les ménages se placent tout seuls entre un départ et une arrivée, et les dates se bloquent.",
      },
      {
        title: "Le suivi en direct",
        text: "Qui est en route, qui est arrivé, qui a terminé : vous le voyez en temps réel, avec les photos de fin de ménage.",
      },
      {
        title: "Un tableau de bord complet",
        text: "Planning à 30 jours, ménages à traiter, taux d'occupation, coût du mois et ménages à reprendre.",
      },
      {
        title: "Le linge sous contrôle",
        text: "Renseignez votre blanchisserie : l'outil indique quand déposer le linge et où aller le laver.",
      },
    ],
    cta: { label: "Créer mon espace conciergerie", href: SIGNUP },
    link: { label: "Se connecter", href: `${CRM}/connexion` },
    tone: PAPER,
    mock: <ConciergerieMock />,
  },
  {
    index: "02",
    label: "Propriétaires",
    title: (
      <>
        Vous gardez un œil, <em>sans rien gérer.</em>
      </>
    ),
    lead: "Votre conciergerie vous invite dans un espace simple, à ses couleurs : vous voyez ce qui se passe dans votre logement, sans avoir à appeler.",
    points: [
      {
        title: "Les ménages, jour après jour",
        text: "Les passages à venir et ceux déjà faits, avec leur statut, pour chacun de vos logements.",
      },
      {
        title: "Le jour même, en direct",
        text: "Le nettoyeur est en route, il est arrivé, le logement est prêt : tout se suit sur une carte.",
      },
      {
        title: "Un accès en lecture seule",
        text: "Votre conciergerie reste aux commandes. Vous consultez, elle gère, et seuls vos logements sont visibles.",
      },
    ],
    cta: { label: "Accéder à mon espace propriétaire", href: SIGNUP },
    link: { label: "Se connecter", href: `${CRM}/connexion` },
    tone: NAVY,
    mock: <ProprietaireMock />,
  },
  {
    index: "03",
    label: "Nettoyeurs",
    title: (
      <>
        Des missions près de chez vous, <em>vérifiées.</em>
      </>
    ),
    lead: "Indépendants ou entreprises de nettoyage : recevez des ménages de logements en location courte durée et travaillez à votre rythme.",
    points: [
      {
        title: "Vous choisissez vos missions",
        text: "Les missions proches de vous s'affichent : vous acceptez celles qui vous conviennent, aux horaires qui vous arrangent.",
      },
      {
        title: "Un parcours guidé",
        text: "Le ménage se déroule étape par étape, pièce par pièce, avec des photos en fin de passage.",
      },
      {
        title: "Des profils vérifiés",
        text: "Pièce d'identité, SIRET et documents à jour : conciergeries et propriétaires savent à qui ils confient leurs clés.",
      },
    ],
    cta: { label: "Espace nettoyeurs et sociétés de nettoyage", href: `${CRM}/nettoyeur` },
    link: { label: "Se connecter", href: `${CRM}/nettoyeur` },
    tone: SOFT,
    mock: <NettoyeurMock />,
  },
];

const steps = [
  {
    mark: "1",
    title: "Vous créez votre espace",
    text: "Conciergerie, propriétaire ou nettoyeur : l'inscription prend quelques minutes, sans engagement.",
  },
  {
    mark: "2",
    title: "Vous connectez vos logements",
    text: "Un lien iCal par plateforme suffit. Les réservations arrivent et les ménages se planifient.",
  },
  {
    mark: "3",
    title: "Chacun suit son rôle",
    text: "Le nettoyeur intervient, la conciergerie pilote, le propriétaire consulte. Tout est visible au même endroit.",
  },
];

export default function EspacePartenairesPage() {
  return (
    <>
      {/* HÉRO */}
      <section className={NAVY} aria-label="Espace partenaires ProClean">
        <div className="mx-auto max-w-[1680px] px-6 py-20 md:px-12 md:py-32">
          <p className={`${LABEL} text-[#667085]`}>Espace partenaires</p>
          <h1 className="lp-serif mt-8 max-w-5xl text-[2.75rem] leading-[0.98] sm:text-7xl xl:text-[5.5rem]">
            <LineRise delay={0.1}>
              Conciergeries, propriétaires, nettoyeurs.
            </LineRise>
            <LineRise delay={0.24} className="text-[#1d6fe0]">
              <em>Conciergeries, propriétaires, nettoyage.</em>
            </LineRise>
          </h1>
          <FadeIn delay={0.5} className="mt-10 grid max-w-2xl gap-8">
            <p className="text-lg leading-relaxed text-[#475467] sm:text-xl">
              ProClean met en relation les conciergeries et les propriétaires de
              logements en location courte durée avec des nettoyeurs vérifiés.
              Réservations synchronisées, ménages planifiés, suivi en direct.
            </p>
            <p className="inline-flex w-fit items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-[#1e3a6e] shadow-sm">
              <span aria-hidden className="h-2 w-2 rounded-full bg-[#1d6fe0]" />
              Devis en 30 min
            </p>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-8">
              <Cta href={SIGNUP}>Créer mon espace</Cta>
              <a
                href={`${CRM}/connexion`}
                className={`${LINK} self-start text-[#101828] focus-visible:outline-[#1e3a6e] sm:self-auto`}
              >
                Se connecter
              </a>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* TROIS ESPACES */}
      {audiences.map((a) => (
        <section key={a.index} className={a.tone} aria-label={a.label}>
          <div className="mx-auto grid max-w-[1680px] gap-12 px-6 py-20 md:px-12 md:py-32 lg:grid-cols-12 lg:gap-16">
            <Reveal className="lg:col-span-5">
              <p className={`${LABEL} flex items-center gap-4 text-[#667085]`}>
                <span className="lp-serif whitespace-nowrap text-2xl normal-case tracking-normal">
                  <em>N° {a.index}</em>
                </span>
                <span aria-hidden className="h-px w-10 bg-slate-400" />
                {a.label}
              </p>
              <h2
                className={`${H2} lp-serif mt-8 !text-[2.4rem] sm:!text-5xl xl:!text-[3.75rem]`}
              >
                {a.title}
              </h2>
              <p className="mt-8 max-w-xl text-lg leading-relaxed text-[#475467] sm:text-xl">
                {a.lead}
              </p>
              <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-8">
                <Cta href={a.cta.href}>{a.cta.label}</Cta>
                {a.link ? (
                  <a
                    href={a.link.href}
                    className={`${LINK} self-start text-[#101828] focus-visible:outline-[#1e3a6e] sm:self-auto`}
                  >
                    {a.link.label}
                  </a>
                ) : null}
              </div>
            </Reveal>
            <div className="grid items-start gap-10 lg:col-span-7 xl:grid-cols-[270px_1fr]">
              <Reveal y={24}>{a.mock}</Reveal>
              <ul>
              {a.points.map((point, i) => (
                <Reveal
                  as="li"
                  key={point.title}
                  y={20}
                  delay={0.06 * i}
                  className="border-t border-[#101828]/15 py-7"
                >
                  <span className="block text-xl font-semibold tracking-tight text-[#101828]">
                    {point.title}
                  </span>
                  <span className="mt-1.5 block text-base leading-relaxed text-[#475467] sm:text-lg">
                    {point.text}
                  </span>
                </Reveal>
              ))}
              </ul>
            </div>
          </div>
        </section>
      ))}

      {/* COMMENT ÇA MARCHE */}
      <section className="bg-white" aria-label="Comment ça marche">
        <div className="mx-auto max-w-[1680px] px-6 py-20 md:px-12 md:py-32">
          <Reveal>
            <p className={`${LABEL} text-[#667085]`}>Comment ça marche</p>
            <h2 className={`${H2} mt-8 max-w-4xl`}>
              Trois étapes, <em>et c&apos;est lancé.</em>
            </h2>
          </Reveal>
          <ol className="mt-14 grid gap-10 md:grid-cols-3">
            {steps.map((step, i) => (
              <Reveal
                as="li"
                key={step.title}
                y={20}
                delay={0.08 * i}
                className="border-t border-ink/80 pt-6"
              >
                <span className="lp-serif block text-5xl text-[#1d6fe0]">
                  {step.mark}
                </span>
                <span className="mt-4 block text-xl font-semibold tracking-tight text-ink">
                  {step.title}
                </span>
                <span className="mt-2 block text-base leading-relaxed text-[#475467] sm:text-lg">
                  {step.text}
                </span>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* CONTACT */}
      <section className={PAPER} aria-label="Une question">
        <div className="mx-auto flex max-w-[1680px] flex-col gap-8 px-6 py-20 md:flex-row md:items-center md:justify-between md:px-12 md:py-28">
          <div>
            <h2 className="lp-serif text-4xl sm:text-5xl">
              Une question avant de vous lancer ?
            </h2>
            <p className="mt-4 max-w-xl text-lg text-[#475467]">
              Écrivez-nous : devis en 30 min, et nous pouvons vous montrer
              l&apos;outil.
            </p>
          </div>
          <a
            href={`mailto:${siteConfig.email}?subject=Espace%20partenaires%20ProClean`}
            className={`${LINK} self-start text-[#101828] focus-visible:outline-[#1e3a6e] md:self-auto ${FOCUS}`}
          >
            {siteConfig.email}
          </a>
        </div>
      </section>
    </>
  );
}
