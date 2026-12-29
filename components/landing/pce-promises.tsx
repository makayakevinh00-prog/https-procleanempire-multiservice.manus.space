import { Reveal } from "@/components/home/reveal";
import { SwingIn, Tilt } from "@/components/landing/tilt";
import { H2, LABEL } from "@/components/landing/ui";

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

export function PceGuarantees() {
  return (
    <section id="garanties" className="scroll-mt-16 overflow-x-clip bg-white" aria-labelledby="lp-risque">
      <div className="mx-auto max-w-[1400px] px-6 py-24 md:px-12 md:py-32">
        <Reveal>
          <h2 id="lp-risque" className={H2}>
            Le risque est pour nous, <em>pas pour vous.</em>
          </h2>
        </Reveal>
        <ol className="mt-14 grid gap-6 md:grid-cols-3">
          {guarantees.map((item, index) => (
            <li key={item.title} className="flex">
              <SwingIn className="flex w-full">
                <Tilt className="flex-1 rounded-[1.25rem] border border-[#dbe6fc] bg-white p-8 transition-shadow duration-300 hover:shadow-[0_40px_60px_-30px_rgba(30,58,110,0.45)]">
                  <span aria-hidden className="text-4xl font-extrabold text-[#1d6fe0]">{index + 1}</span>
                  <h3 className="mt-5 text-2xl font-semibold tracking-tight text-ink">{item.title}</h3>
                  <p className="mt-2 text-lg leading-relaxed text-[#475467]">{item.text}</p>
                </Tilt>
              </SwingIn>
            </li>
          ))}
        </ol>
        <p className="mt-8 text-lg font-semibold text-[#1e3a6e]">Nous prenons 2 nouveaux sites par mois seulement, pour garder la qualité.</p>
      </div>
    </section>
  );
}
