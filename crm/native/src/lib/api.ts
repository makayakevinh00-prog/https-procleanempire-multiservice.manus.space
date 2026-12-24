import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** Même base et mêmes fonctions que le site : le lien personnel du nettoyeur sert de clé à chaque appel. */
/** Créé à la demande : sans clés, l'app s'ouvre et affiche une erreur lisible au lieu de se fermer au démarrage. */
let client: SupabaseClient | null = null;
const getClient = () => {
  if (!url || !key) throw new Error("Configuration manquante : l'application n'est pas reliée au serveur.");
  client ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
};

/** « INDISPONIBLE: ce ménage… » devient « Ce ménage… » : le préfixe technique n'est pas pour l'utilisateur. */
export const cleanMessage = (m: string) => {
  const t = m.replace(/^[A-ZÉÈ]+:\s*/, "").trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : "Une erreur est survenue.";
};

export class ApiError extends Error {}

const SITE = (process.env.EXPO_PUBLIC_SITE_URL ?? "https://proclean-crm.vercel.app").replace(/\/$/, "");

async function post<T>(path: string, body: Record<string, unknown>): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${SITE}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new ApiError("Impossible de joindre le serveur. Vérifiez votre connexion internet.");
  }
  const json = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !json) throw new ApiError(json?.error ?? "Une erreur est survenue. Réessayez dans un instant.");
  return json;
}

/** Connexion par e-mail : le serveur envoie un code à l'adresse du compte (même réponse si le compte n'existe pas). */
export const requestLoginCode = (email: string) => post<{ ok: true }>("/api/nettoyeur/connexion/demande", { email });

/** Le code est bon : le serveur remet le lien personnel (la clé de tous les appels de l'application). */
export const verifyLoginCode = async (email: string, code: string) => (await post<{ ok: true; token: string }>("/api/nettoyeur/connexion/valider", { email, code })).token;

export async function rpc<T = unknown>(fn: string, args: Record<string, unknown>): Promise<T> {
  let res;
  try { res = await getClient().rpc(fn, args); } catch (e) { throw new ApiError(e instanceof Error ? e.message : "Une erreur est survenue."); }
  const { data, error } = res;
  if (error) throw new ApiError(cleanMessage(error.message));
  return data as T;
}

export type Overview = {
  name: string; email: string; phone: string | null; city: string | null; postal_code: string | null; address_line: string | null;
  radius_km: number; online: boolean; has_iban: boolean; iban_hint: string | null; done: number; week_jobs?: number; month_jobs?: number;
  today_amount: number; week_amount: number; pending_amount: number; to_pay_amount: number; in_payout_amount: number; paid_amount: number;
  payouts: { period_start: string; period_end: string; amount: number; jobs: number; status: string; paid_on: string | null }[];
};

export type Job = {
  id: string; title: string; date: string; window_start: string; window_end: string; hours: number | null;
  city: string | null; postal_code: string | null; amount: number; distance_km?: number | null;
};

export type MyJob = Job & {
  address: string | null; access_notes: string | null; status: string; arrived_at: string | null; cleaner_note: string | null; review_note: string | null;
  photos_before: number; photos_after: number; ai_status: string | null;
};

export type Identity = { id: string; name: string; email: string; status: "a_verifier" | "en_cours" | "verifie" | "echec" | "non_requis"; session_id: string | null; verified_at: string | null };

export const api = (token: string) => ({
  training: () => rpc<import("./formation").TrainingState>("cleaner_training", { p_token: token }),
  trainingQuestions: (module: string) => rpc<import("./formation").TrainingQuestion[]>("cleaner_training_questions", { p_token: token, p_module: module }),
  trainingSubmit: (module: string, answers: Record<string, number>) => rpc<import("./formation").TrainingResult>("cleaner_training_submit", { p_token: token, p_module: module, p_answers: answers }),
  identity: () => rpc<Identity>("cleaner_identity", { p_token: token }),
  overview: () => rpc<Overview>("cleaner_overview", { p_token: token }),
  openJobs: async () => (await rpc<{ jobs: Job[] }>("cleaner_open_jobs", { p_token: token })).jobs ?? [],
  myJobs: async () => (await rpc<{ jobs: MyJob[]; require_photos: boolean }>("cleaner_my_jobs", { p_token: token })),
  setOnline: (online: boolean) => rpc("cleaner_set_online", { p_token: token, p_online: online }),
  accept: (job: string) => rpc("cleaner_accept_job", { p_token: token, p_job: job }),
  release: (job: string) => rpc("cleaner_release_job", { p_token: token, p_job: job }),
  arrive: (job: string) => rpc("cleaner_arrive", { p_token: token, p_job: job }),
  addPhoto: (job: string, kind: "avant" | "apres", b64: string) =>
    rpc("cleaner_add_photo", { p_token: token, p_job: job, p_kind: kind, p_content_type: "image/jpeg", p_data_b64: b64 }),
  finish: (job: string, note: string) => rpc("cleaner_finish_job", { p_token: token, p_job: job, p_note: note }),
  requestPayout: () => rpc<{ amount: number; invoice_no: string }>("cleaner_request_payout", { p_token: token }),
  pushSubscribe: (endpoint: string) => rpc("cleaner_push_subscribe", { p_token: token, p_endpoint: endpoint, p_p256dh: "apns", p_auth: "apns" }),
  ping: (lat: number, lng: number) => rpc("cleaner_ping", { p_token: token, p_lat: lat, p_lng: lng }),
});
export type Api = ReturnType<typeof api>;
