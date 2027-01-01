/** Au-delà, l'écran dit que le chargement est trop long et propose de réessayer. */
export const ATTENTE = 12_000;

/**
 * Calcule une page. La connexion renvoie toute seule vers le seul espace mémorisé ; quand cet espace n'existe pas dans
 * l'application (agent, livreur), on montre le choix des espaces au lieu de quitter l'application dès l'ouverture.
 */
export async function ouvrePage<T>(path: string, query: Record<string, string>, page: (q: Record<string, string>) => T | Promise<T>, renvoi: (e: unknown) => string | null, dansApp: (url: string) => boolean): Promise<T> {
  try { return await page(query); }
  catch (e) {
    const url = renvoi(e);
    if (path !== "/connexion" || query.choisir || url === null || dansApp(url)) throw e;
    return page({ ...query, choisir: "1" });
  }
}
