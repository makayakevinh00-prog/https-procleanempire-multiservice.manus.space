/** En-têtes qui rangent la réponse dans le fil du client. Rien si l'identifiant reçu n'est pas un Message-ID d'e-mail. */
export function replyHeaders(messageId: string | null | undefined): Record<string, string> | undefined {
  const m = /^<?([^\s<>@]+@[^\s<>@]+)>?$/.exec(messageId ?? "");
  return m ? { "In-Reply-To": `<${m[1]}>`, References: `<${m[1]}>` } : undefined;
}
