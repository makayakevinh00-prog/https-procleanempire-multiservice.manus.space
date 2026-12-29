/** Page demandée par un clic sur un lien, ou null si ce clic ne change pas de page dans cet onglet. */
export function cibleNavigation(c: { href: string; ici: string; target?: string; download?: boolean; special?: boolean }): string | null {
  if (c.special || c.download || (c.target && c.target !== "_self")) return null;
  let to: URL, from: URL;
  try { to = new URL(c.href); from = new URL(c.ici); } catch { return null; }
  if (to.origin !== from.origin || to.pathname.startsWith("/api/")) return null;
  if (to.pathname === from.pathname && to.search === from.search) return null;
  return to.pathname;
}
