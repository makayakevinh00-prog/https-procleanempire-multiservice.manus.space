import "@/components/landing/landing.css";
import Link from "next/link";
import { Cta } from "@/components/landing/ui";

export function CtaBand() {
  return (
    <section className="lp-night bg-[#0b1730] text-white">
      <div className="mx-auto flex max-w-[1400px] flex-col gap-8 px-6 py-16 md:px-12 md:py-20 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="lp-serif text-4xl leading-[1.05] [text-wrap:balance] sm:text-5xl">
            Parlons de <em>vos locaux.</em>
          </h2>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-slate-300">
            Nous venons les voir gratuitement, puis vous recevez un prix fixe.
          </p>
        </div>
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-8">
          <Cta light href="/devis">Demander un devis</Cta>
          <Link href="/contact" className="inline-flex min-h-11 items-center border-b border-current pb-0.5 text-base font-semibold hover:opacity-70">
            Être rappelé
          </Link>
        </div>
      </div>
    </section>
  );
}
