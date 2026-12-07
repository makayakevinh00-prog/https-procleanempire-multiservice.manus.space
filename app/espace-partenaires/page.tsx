import "@/components/landing/landing.css";
import { Reveal } from "@/components/home/reveal";
import { buildMetadata, siteConfig } from "@/lib/site";

export const metadata = buildMetadata({
  title:
    "Espace partenaires : conciergeries, propriétaires, sociétés de nettoyage",
  description:
    "Conciergeries, propriétaires et sociétés de nettoyage : connectez-vous à votre espace ProClean Empire ou créez votre compte.",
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
