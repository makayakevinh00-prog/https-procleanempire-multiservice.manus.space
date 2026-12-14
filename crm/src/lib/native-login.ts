import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Connexion de l'application mobile « Nettoyeur » par adresse e-mail.
 * Le code est calculé (HMAC) à partir de l'adresse et d'une plage de 10 minutes : aucune table à créer, rien à stocker.
 * Il tient en 8 caractères (alphabet sans 0/O/1/I) soit 2^40 possibilités : même en essayant sans arrêt pendant sa validité, le deviner est hors de portée.
 */
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // 32 caractères exactement
const SLOT_MS = 10 * 60 * 1000;
export const CODE_LENGTH = 8;

export const normalizeEmail = (v: unknown) =>
  String(v ?? "")
    .trim()
    .toLowerCase();
export const emailOk = (e: string) =>
  e.length <= 254 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);

/** Ce que l'utilisateur tape : majuscules, sans espace ni tiret. */
export const normalizeCode = (v: unknown) =>
  String(v ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");

const slotOf = (at: number) => Math.floor(at / SLOT_MS);

function codeFor(secret: string, email: string, slot: number): string {
  const mac = createHmac("sha256", secret)
    .update(`native-login|${email}|${slot}`)
    .digest();
  let out = "";
  for (let i = 0; i < CODE_LENGTH; i++) out += ALPHABET[mac[i] & 31];
  return out;
}

/** Code à envoyer maintenant (valable de 10 à 20 minutes selon le moment de la demande). */
export const currentCode = (secret: string, email: string, now = Date.now()) =>
  codeFor(secret, email, slotOf(now));

/** « ABCD-EFGH » : plus lisible dans l'e-mail. */
export const prettyCode = (code: string) =>
  `${code.slice(0, 4)}-${code.slice(4)}`;

/** Accepte le code de la plage en cours et celui de la plage précédente. */
export function codeValid(
  secret: string,
  email: string,
  typed: unknown,
  now = Date.now(),
): boolean {
  const t = normalizeCode(typed);
  if (t.length !== CODE_LENGTH) return false;
  const given = Buffer.from(t);
  return [slotOf(now), slotOf(now) - 1].some((s) => {
    const want = Buffer.from(codeFor(secret, email, s));
    return want.length === given.length && timingSafeEqual(want, given);
  });
}

/**
 * Limiteur en mémoire (par instance du serveur) : une aide en plus, pas une garantie.
 * La vraie protection est la taille du code ci-dessus.
 */
export function makeLimiter(max: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  return (key: string, now = Date.now()): boolean => {
    const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    if (recent.length >= max) {
      hits.set(key, recent);
      return false;
    }
    recent.push(now);
    hits.set(key, recent);
    if (hits.size > 5000)
      for (const [k, v] of hits)
        if (v.every((t) => now - t >= windowMs)) hits.delete(k);
    return true;
  };
}
