import Image from "next/image";

/** Signature PCE : pictogramme, « PCE » puis « Facility Service », comme sur les supports commerciaux. */
export function BrandLockup({ inverted = false, size = "md" }: { inverted?: boolean; size?: "md" | "lg" }) {
  const large = size === "lg";
  return (
    <span className="flex items-center gap-2.5">
      <span className={inverted ? "rounded-lg bg-white p-2" : ""}>
        <Image
          src="/media/logo/proclean-empire-logo.png"
          alt=""
          width={187}
          height={344}
          priority={!inverted}
          className={large ? "h-12 w-auto" : "h-9 w-auto"}
        />
      </span>
      <span className="flex flex-col leading-none">
        <span className={`font-extrabold tracking-tight ${large ? "text-2xl" : "text-[17px]"} ${inverted ? "text-white" : "text-[#1e3a6e]"}`}>
          PCE
        </span>
        <span className={`mt-0.5 whitespace-nowrap font-semibold ${large ? "text-sm" : "text-[11px]"} ${inverted ? "text-slate-200" : "text-[#475467]"}`}>
          Facility Service
        </span>
      </span>
    </span>
  );
}
