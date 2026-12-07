/**
 * Nouvelle tentative réseau pour le téléphone du nettoyeur (4G instable dans un sous-sol ou un ascenseur) : une coupure ne doit pas perdre le film ni bloquer l'écran.
 * On ne réessaie que ce qui peut passer au second essai : coupure réseau, délai dépassé, 408, 429, 5xx. Une erreur 4xx (refus, photo trop lourde) est définitive.
 */
export const RETRY_DELAYS_MS = [800, 2500];
const wait = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));
export const retryableStatus = (s: number) => s === 408 || s === 429 || s >= 500;

/** Exécute `fn` ; s'il lève une exception (réseau) ou si `again(résultat)` est vrai, recommence après un court délai. Renvoie le dernier résultat, ou relève la dernière erreur. */
export async function withRetry<T>(fn: () => Promise<T>, opts: { delays?: number[]; again?: (r: T) => boolean; sleep?: (ms: number) => Promise<void> } = {}): Promise<T> {
  const delays = opts.delays ?? RETRY_DELAYS_MS, sleep = opts.sleep ?? wait;
  for (let i = 0; ; i++) {
    try {
      const r = await fn();
      if (i < delays.length && opts.again?.(r)) { await sleep(delays[i]!); continue; }
      return r;
    } catch (e) {
      if (i >= delays.length) throw e;
      await sleep(delays[i]!);
    }
  }
}

/** fetch avec nouvelle tentative (coupure réseau, 408, 429, 5xx). */
export const fetchRetry = (url: string, init: RequestInit, opts: { delays?: number[]; sleep?: (ms: number) => Promise<void> } = {}) =>
  withRetry(() => fetch(url, init), { ...opts, again: (r) => retryableStatus(r.status) });
