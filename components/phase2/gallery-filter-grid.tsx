"use client";

import Image from "next/image";
import { useState } from "react";
import { FOCUS } from "@/components/landing/ui";
import { galleryCategories, galleryItems } from "@/lib/content/phase2";

const filters = ["Toutes", ...galleryCategories] as const;

export function GalleryFilterGrid() {
  const [active, setActive] = useState<(typeof filters)[number]>("Toutes");
  const items = galleryItems.filter((item) => active === "Toutes" || item.category === active);

  return (
    <section className="mx-auto max-w-[1400px] px-6 py-12 md:px-12 md:py-20" aria-label="Photos d'interventions">
      <div className="flex flex-wrap gap-2">
        {filters.map((filter) => (
          <button
            key={filter}
            type="button"
            onClick={() => setActive(filter)}
            aria-pressed={filter === active}
            className={`min-h-11 rounded-full px-5 text-base font-semibold transition-colors ${FOCUS} focus-visible:outline-[#1d6fe0] ${filter === active ? "bg-[#1e3a6e] text-white" : "bg-[#f0f4fc] text-[#1e3a6e] hover:bg-[#dbe6fc]"}`}
          >
            {filter}
          </button>
        ))}
      </div>
      <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-3">
        {items.map((item) => (
          <li key={item.image}>
            <div className="relative aspect-[4/3] overflow-hidden rounded-[20px] bg-[#dbe6fc] sm:rounded-[28px]">
              <Image src={item.image} alt={item.alt} fill sizes="(min-width: 1024px) 430px, 50vw" className="object-cover" style={{ objectPosition: item.position }} />
            </div>
            <p className="mt-3 text-base font-semibold leading-snug sm:text-xl">{item.title}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
