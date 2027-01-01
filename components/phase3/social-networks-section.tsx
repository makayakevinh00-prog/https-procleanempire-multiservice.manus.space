import { socialLinks } from "@/lib/content/phase3";

export function SocialNetworksSection() {
  return (
    <section className="bg-[#f0f4fc]" aria-labelledby="reseaux">
      <div className="mx-auto max-w-[1400px] px-6 py-16 md:px-12 md:py-20">
        <h2 id="reseaux" className="lp-serif text-4xl leading-[1.05] sm:text-5xl">
          Suivez <em>les chantiers.</em>
        </h2>
        <ul className="mt-8 border-b border-[#1e3a6e]/15">
          {socialLinks.map((social) => (
            <li key={social.label} className="border-t border-[#1e3a6e]/15">
              <a href={social.href} target="_blank" rel="noreferrer" className="flex min-h-16 flex-wrap items-center justify-between gap-x-6 py-3 transition-colors hover:text-[#1d6fe0]">
                <span className="text-xl font-bold tracking-tight">{social.label}</span>
                <span className="text-lg text-[#475467]">{social.description}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
