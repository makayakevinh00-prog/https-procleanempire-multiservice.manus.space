import type { Espace } from "./donnees";

/** Espace inventé : l'iPhone simulé (EXPO_PUBLIC_ESSAI) et les aperçus. Aucun vrai nom, aucune vraie adresse. */
const plus = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
export function demo(token: string): Espace {
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
  const L = (i: number, name: string, city: string, x: object = {}) => ({ id: `0000000${i}-0000-4000-8000-000000000000`, name, city, platform: "airbnb", has_ical: true, last_sync_at: null, last_sync_error: null, price: 65, checkout_time: "11:00", address: "1 rue de l'Exemple", postal_code: "75000", access_notes: "Boîte à clés", linen_clean: 4, linen_dirty: 1, linen_per_stay: 2, has_guide: true, rooms: null, ref_photos: 6, next_checkout: plus(today, i), stays: 4, ...x });
  const M = (i: number, n: number, title: string, status: string, cleaner: string | null, x: object = {}) => ({ id: `1000000${i}-0000-4000-8000-000000000000`, title, date: plus(today, n), status, city: "Paris", price: 65, window_start: "11:00:00", window_end: "15:00:00", cleaner, arrived: false, tasks_done: 0, tasks: 8, photos: 0, redo: false, summary: null, ai_status: null, ...x });
  return {
    token, today,
    profil: { kind: "conciergerie", managed: false, name: "Clés du Modèle", display_name: "Clés du Modèle", primary: "#004aad", accent: "#1d6fe0", logo: null },
    logements: [L(1, "Studio Exemple", "Paris"), L(2, "Loft Modèle", "Cergy", { linen_clean: 1 }), L(3, "Duplex Essai", "Pontoise", { has_ical: false, next_checkout: null, has_guide: false, stays: 0 })],
    menages: [M(1, 0, "Studio Exemple", "acceptee", "Camille", { arrived: true, tasks_done: 5, photos: 3 }), M(2, 0, "Loft Modèle", "acceptee", "Sacha"), M(3, 1, "Duplex Essai", "ouverte", null), M(4, 2, "Studio Exemple", "acceptee", "Camille"), M(5, 4, "Loft Modèle", "acceptee", "Sacha"), M(6, 4, "Studio Exemple", "ouverte", null), M(7, -1, "Loft Modèle", "validee", "Sacha", { tasks_done: 8, photos: 9, ai_status: "ok", summary: "Logement propre, lit fait." })],
    direct: [{ job: "10000001-0000-4000-8000-000000000000", title: "Studio Exemple", status: "acceptee", cleaner: "Camille", arrived_at: `${today}T10:04:00Z`, moving: false, eta_minutes: null }, { job: "10000002-0000-4000-8000-000000000000", title: "Loft Modèle", status: "acceptee", cleaner: "Sacha", arrived_at: null, moving: true, eta_minutes: 12 }],
    plan: { stays: [], alerts: { unassigned: [{ id: "10000003-0000-4000-8000-000000000000", listing: "Duplex Essai", date: plus(today, 1), start: "11:00:00" }], redo: [], tight: [] }, kpi: { done_month: 18, redo_month: 1, cost_month: 1170, occupancy_pct: 72 } },
    equipe: { settings: { require_identity: true, require_training: false }, listings: [1, 2, 3].map((i) => ({ id: `0000000${i}-0000-4000-8000-000000000000`, name: ["Studio Exemple", "Loft Modèle", "Duplex Essai"][i - 1]!, own_team: i === 1 })), members: [{ id: "m1", kind: "independant", name: "Camille Exemple", email: "camille@example.invalid", phone: "0100000000", siret_verified: true, status: "actif", identity: "verifie", trained: true, online: true, jobs_done: 24, docs: [] }, { id: "m2", kind: "entreprise", name: "Net Essai", email: "net@example.invalid", phone: null, siret_verified: true, status: "actif", identity: "en_cours", trained: false, online: false, jobs_done: 0, docs: [{ id: "d", expired: false, soon: true }] }] }
  };
}
