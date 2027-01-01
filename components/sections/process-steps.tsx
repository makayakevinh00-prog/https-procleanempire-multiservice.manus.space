import "@/components/landing/landing.css";
import { H2 } from "@/components/landing/ui";
import { processSteps } from "@/lib/content/phase2";

/** Les quatre étapes, du premier contact au premier passage. */
export function ProcessSteps() {
  return (
    <section className="bg-[#f0f4fc]" aria-labelledby="etapes">
      <div className="mx-auto max-w-[1400px] px-6 py-16 md:px-12 md:py-24">
        <h2 id="etapes" className={H2}>
          Comment <em>ça se passe.</em>
        </h2>
        <ol className="mt-10 grid gap-6 sm:grid-cols-2 sm:gap-8 lg:mt-14 lg:grid-cols-4">
          {processSteps.map((step, index) => (
            <li key={step.title} className="border-t-2 border-[#1d6fe0] pt-4 max-sm:grid max-sm:grid-cols-[2.5rem_1fr] sm:pt-5">
              <span aria-hidden className="lp-serif text-3xl leading-none text-[#1d6fe0] max-sm:row-span-2 sm:text-4xl">{index + 1}</span>
              <h3 className="sm:mt-3 text-xl font-bold tracking-tight">{step.title}</h3>
              <p className="mt-1 text-lg sm:mt-2 leading-relaxed text-[#475467]">{step.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
