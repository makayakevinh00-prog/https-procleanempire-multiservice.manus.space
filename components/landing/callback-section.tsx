import { CallbackForm } from "@/components/forms/callback-form";
import { Reveal } from "@/components/home/reveal";
import { siteConfig } from "@/lib/site";
import { H2, LINK } from "@/components/landing/ui";

/** Bloc « On vous rappelle » (accueil et contact). */
export function CallbackSection() {
  return (
    <section id="rappel" className="scroll-mt-16 bg-[#dbe6fc] text-[#101828]" aria-labelledby="rappel-titre">
      <div className="mx-auto grid max-w-[1400px] items-center gap-10 px-6 py-16 md:px-12 md:py-24 lg:grid-cols-12">
        <Reveal className="lg:col-span-5">
          <h2 id="rappel-titre" className={H2}>
            Pas le temps d&apos;écrire&nbsp;? <em>On vous rappelle.</em>
          </h2>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-[#344054]">
            Laissez votre prénom et votre numéro. Nous vous appelons sous 24&nbsp;h, {siteConfig.hours}.
          </p>
          <a href={siteConfig.phoneHref} className={`${LINK} mt-6 text-[#1e3a6e] focus-visible:outline-[#1d6fe0]`}>
            Ou appelez-nous maintenant
          </a>
        </Reveal>
        <div className="lg:col-span-6 lg:col-start-7">
          <CallbackForm />
        </div>
      </div>
    </section>
  );
}
