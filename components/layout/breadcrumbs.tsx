import Link from "next/link";

type BreadcrumbItem = {
  label: string;
  href?: string;
};

export function Breadcrumbs({ items, dark = false }: { items: BreadcrumbItem[]; dark?: boolean }) {
  return (
    <nav aria-label="Fil d'Ariane" className={`mb-8 text-sm ${dark ? "text-slate-300" : "text-[#475467]"}`}>
      <ol className="flex flex-wrap items-center gap-2">
        {items.map((item, index) => (
          <li key={`${item.label}-${index}`} className="flex items-center gap-2">
            {item.href ? (
              <Link href={item.href} className={dark ? "hover:text-white" : "hover:text-[#1e3a6e]"}>
                {item.label}
              </Link>
            ) : (
              <span className={`font-medium ${dark ? "text-white" : "text-[#101828]"}`}>{item.label}</span>
            )}
            {index < items.length - 1 ? <span>/</span> : null}
          </li>
        ))}
      </ol>
    </nav>
  );
}
