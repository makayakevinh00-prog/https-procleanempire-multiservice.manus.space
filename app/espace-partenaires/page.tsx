import "@/components/landing/landing.css";
import { Reveal } from "@/components/home/reveal";
import { buildMetadata, siteConfig } from "@/lib/site";

export const metadata = buildMetadata({
  title:
    "Application de gestion des ménages pour conciergeries et propriétaires",
  description:
    "Conciergeries et propriétaires : gérez les ménages de vos logements en location courte durée avec l'application ProClean Empire. Missions envoyées aux nettoyeurs, suivi et contrôle de chaque ménage.",
  path: "/espace-partenaires",
});

const CRM = "https://proclean-crm.vercel.app";

const spaces = [
  {
    title: "Conciergerie",
    text: "Gérez les ménages de vos logements, vos calendriers et vos nettoyeurs.",
    login: `${CRM}/connexion`,
    signup: `${CRM}/partenaire/inscription`,
  },
  {
    title: "Propriétaire",
    text: "Suivez les ménages de votre logement, invité par votre conciergerie.",
    login: `${CRM}/connexion`,
    signup: `${CRM}/partenaire/inscription`,
  },
  {
    title: "Société de nettoyage",
    text: "Recevez des missions de ménage et suivez vos interventions.",
    login: `${CRM}/nettoyeur`,
    signup: `${CRM}/nettoyeur`,
  },
];

const appPoints = [
  {
    title: "Tous vos ménages au même endroit",
    text: "Vos logements, vos calendriers et les ménages à venir sont réunis dans votre espace : plus besoin de tout organiser par messages.",
  },
  {
    title: "Des nettoyeurs qui reçoivent vos missions",
    text: "Chaque ménage est envoyé aux nettoyeurs dans leur application. Ils l'acceptent, puis vous suivez l'intervention.",
  },
  {
    title: "Un contrôle à chaque passage",
    text: "Le nettoyeur filme le logement avant et après son passage. Vous retrouvez le résultat dans votre espace, sans vous déplacer.",
  },
  {
    title: "Les propriétaires tenus informés",
    text: "Une conciergerie peut inviter ses propriétaires : chacun suit les ménages de son logement depuis son propre compte.",
  },
];

export default function EspacePartenairesPage() {
  return (
    <section className="bg-[#f5f8fd]" aria-label="Espace partenaires">
      <div className="mx-auto max-w-5xl px-6 py-16 md:px-12 md:py-24">
        <h1 className="lp-serif text-4xl leading-tight text-[#101828] sm:text-5xl">
          Espace partenaires
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-[#475467]">
          Retrouvez votre compte ProClean Empire, ou créez-le en quelques
          minutes.
        </p>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {spaces.map((space, i) => (
            <Reveal
              key={space.title}
              y={16}
              delay={0.06 * i}
              className="flex flex-col rounded-2xl border border-[#101828]/10 bg-white p-6"
            >
              <h2 className="text-xl font-semibold tracking-tight text-[#101828]">
                {space.title}
              </h2>
              <p className="mt-2 flex-1 text-base leading-relaxed text-[#475467]">
                {space.text}
              </p>
              <div className="mt-6 flex flex-col gap-3">
                <a
                  href={space.login}
                  className="rounded-full bg-[#1e3a6e] px-5 py-3 text-center text-sm font-semibold text-white transition hover:bg-[#162c55] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1e3a6e]"
                >
                  Se connecter
                </a>
                <a
                  href={space.signup}
                  className="rounded-full border border-[#1e3a6e]/30 px-5 py-3 text-center text-sm font-semibold text-[#1e3a6e] transition hover:bg-[#1e3a6e]/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1e3a6e]"
                >
                  Créer mon compte
                </a>
              </div>
            </Reveal>
          ))}
        </div>

        <div className="mt-20">
          <h2 className="lp-serif text-3xl leading-tight text-[#101828] sm:text-4xl">
            Une application pour gérer les ménages de vos logements.
          </h2>
          <p className="mt-4 max-w-2xl text-lg text-[#475467]">
            ProClean Empire a créé sa propre application pour les
            conciergeries, les propriétaires et les nettoyeurs. Nous pouvons
            organiser, suivre et contrôler les ménages de vos locations courte
            durée avec vous.
          </p>
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {appPoints.map((point, i) => (
              <Reveal
                key={point.title}
                y={16}
                delay={0.06 * i}
                className="rounded-2xl border border-[#101828]/10 bg-white p-6"
              >
                <h3 className="text-lg font-semibold tracking-tight text-[#101828]">
                  {point.title}
                </h3>
                <p className="mt-2 text-base leading-relaxed text-[#475467]">
                  {point.text}
                </p>
              </Reveal>
            ))}
          </div>
        </div>

        <p className="mt-10 text-sm text-[#667085]">
          Une question ? Écrivez-nous à{" "}
          <a className="underline" href={`mailto:${siteConfig.email}`}>
            {siteConfig.email}
          </a>
        </p>
      </div>
    </section>
  );
}
