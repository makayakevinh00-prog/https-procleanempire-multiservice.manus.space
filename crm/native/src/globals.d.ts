declare function require(name: string): any;
declare module "*.webp";
/** Petites fonctions du site utilisées par les versions natives de la carte et du planning. */
declare module "site/lib/live" { export type LiveJob = { cleaner: string | null; pos: [number, number] | null } }
declare module "site/components/partenaire/planning" {
  export type Plan = { today: string; days: number; listings: { id: string; name: string }[]; stays: { l: string; in: string; out: string }[]; blocks: { l: string; start: string; end: string }[]; jobs: { id: string; l: string | null; date: string; status: string }[] };
  export const addDays: (iso: string, n: number) => string; export const JOB_TXT: Record<string, string>;
}
