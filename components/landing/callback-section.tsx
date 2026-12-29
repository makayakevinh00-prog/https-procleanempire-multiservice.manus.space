import { CallbackForm } from "@/components/forms/callback-form";
import { Reveal } from "@/components/home/reveal";
import { siteConfig } from "@/lib/site";
import { H2 } from "@/components/landing/ui";

/** Bloc « On vous rappelle » (accueil et contact). */
export function CallbackSection() {
  return (
    <section id="rappel" className="scroll-mt-16 bg-[#0b1730] text-white" aria-labelledby="rappel-titre">
      <div className="mx-auto grid max-w-[1680px] items-center gap-10 px-5 py-20 md:px-12 md:py-28 lg:grid-cols-12">
        <Reveal className="lg:col-span-5">
          <h2 id="rappel-titre" className={H2}>
            Pas le temps d&apos;écrire ? <em className="!text-[#8fbcff]">On vous rappelle.</em>
          </h2>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-slate-200">
            Laissez votre prénom et votre numéro. Nous vous appelons sous 24&nbsp;h, {siteConfig.hours}.
          </p>
        </Reveal>
        <div className="lg:col-span-6 lg:col-start-7">
          <CallbackForm />
        </div>
      </div>
    </section>
  );
}
