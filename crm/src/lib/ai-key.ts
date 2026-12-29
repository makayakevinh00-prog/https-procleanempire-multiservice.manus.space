/**
 * Clés de l'IA (Anthropic) et envoi des demandes, au même endroit pour toutes les analyses.
 * ANTHROPIC_API_KEY d'abord ; si elle est refusée ou n'a plus de crédit, ANTHROPIC_API_KEY_NEW prend le relais.
 */
export const aiKeys = () => [...new Set([process.env.ANTHROPIC_API_KEY, process.env.ANTHROPIC_API_KEY_NEW].map((k) => k?.trim()).filter((k): k is string => Boolean(k)))];

/** Refus qui vient de la clé ou de son compte : une autre clé peut réussir. */
const keyProblem = (status: number, body: string) => status === 401 || status === 403 || (status === 400 && /credit balance|billing/i.test(body));

/** Envoie la demande. Renvoie la dernière réponse reçue (texte déjà lu en cas d'erreur). Un délai dépassé ou une coupure lève une erreur, comme fetch. */
export async function aiSend(payload: unknown, timeoutMs: number): Promise<{ ok: true; json: any } | { ok: false; status: number; detail: string }> {
  const body = JSON.stringify(payload), signal = AbortSignal.timeout(timeoutMs); // délai commun à tous les essais
  const call = (auth: Record<string, string>) => fetch("https://api.anthropic.com/v1/messages", { method: "POST", signal, headers: { ...auth, "anthropic-version": "2023-06-01", "content-type": "application/json" }, body });
  let last = { ok: false as const, status: 401, detail: "" };
  for (const key of aiKeys()) {
    let res = await call({ "x-api-key": key });
    // Certaines clés s'envoient en « Bearer » : second essai avant de passer à la suivante.
    if (res.status === 401 && !key.startsWith("sk-ant-api")) res = await call({ authorization: `Bearer ${key}` });
    if (res.ok) return { ok: true, json: await res.json() };
    last = { ok: false, status: res.status, detail: await res.text().catch(() => "") };
    if (!keyProblem(last.status, last.detail)) return last;
    console.error("[ia] clé refusée ou sans crédit", { status: last.status });
  }
  return last;
}
