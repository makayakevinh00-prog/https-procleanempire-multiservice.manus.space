import { ReactNode } from "react";

type Kind = "sparkle" | "home" | "shop" | "star";

const paths: Record<Kind, ReactNode> = {
  sparkle: (
    <>
      <path d="M32 6l5 15 15 5-15 5-5 15-5-15-15-5 15-5 5-15z" />
      <path d="M50 40l2.5 7 7 2.5-7 2.5L50 59l-2.5-7-7-2.5 7-2.5L50 40z" />
    </>
  ),
  home: (
    <>
      <path d="M8 31L32 10l24 21" />
      <path d="M14 27v26h36V27" />
      <path d="M26 53V38h12v15" />
    </>
  ),
  shop: (
    <>
      <path d="M8 24l5-14h38l5 14" />
      <path d="M8 24c0 4 3 6 6.7 6S21 28 21 24c0 4 3 6 5.7 6S32 28 32 24c0 4 3 6 5.7 6S43 28 43 24c0 4 3 6 6.7 6S56 28 56 24" />
      <path d="M12 32v22h40V32" />
      <path d="M26 54V42h12v12" />
    </>
  ),
  star: (
    <>
      <path d="M32 6l7 16 17 2-13 12 4 17-15-9-15 9 4-17L8 24l17-2 7-16z" />
    </>
  )
};

export function Visual({ kind, label, className = "" }: { kind: Kind; label: string; className?: string }) {
  return (
    <div
      role="img"
      aria-label={label}
      className={`relative flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#e6effb] via-[#f3f7fd] to-white ${className}`}
    >
      <div aria-hidden className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#1d6fe0]/10" />
      <div aria-hidden className="absolute -bottom-20 -left-10 h-56 w-56 rounded-full bg-[#1e3a6e]/10" />
      <svg
        aria-hidden
        viewBox="0 0 64 64"
        className="relative h-1/3 w-1/3 max-h-48 max-w-48 text-[#1e3a6e]"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {paths[kind]}
      </svg>
    </div>
  );
}
