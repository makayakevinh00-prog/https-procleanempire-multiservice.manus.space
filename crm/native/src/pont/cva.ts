/** « class-variance-authority » en plus petit : les classes de base, puis celles de chaque variante choisie. */
export const cva = (base: string, o: { variants: Record<string, Record<string, string>>; defaultVariants?: Record<string, string> }) => (p: Record<string, string | null | undefined> = {}) =>
  [base, ...Object.entries(o.variants).map(([k, v]) => v[p[k] ?? o.defaultVariants?.[k] ?? ""] ?? "")].join(" ");
