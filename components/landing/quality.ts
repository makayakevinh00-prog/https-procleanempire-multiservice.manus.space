/**
 * Réglage automatique de la netteté : on mesure la durée réelle des images.
 * Trop lent, on allège ; largement fluide, on affine jusqu'à la définition de l'écran (2 au plus).
 */
export function createGovernor(apply: (ratio: number, slow: boolean) => void) {
  const best = Math.min(window.devicePixelRatio || 1, 2);
  let ratio = Math.min(best, 1.5);
  let frames = 0;
  let total = 0;
  let calm = 0;
  let lowered = false;
  let slow = 0;
  let warmup = 1; // la première seconde (chargement de la page) ne compte pas
  return {
    ratio,
    /** À appeler à chaque image, avec le temps écoulé en secondes. */
    frame(seconds: number) {
      if (seconds > 0.4) return; // onglet en pause : mesure sans valeur
      if (warmup > 0) {
        warmup -= seconds;
        return;
      }
      frames += 1;
      total += seconds;
      if (total < 0.6 || frames < 5) return;
      const average = total / frames;
      frames = 0;
      total = 0;
      if (average > 0.021) {
        calm = 0;
        if (++slow < 2) return; // un à-coup isolé ne suffit pas
        slow = 0;
        const next = Math.max(0.7, ratio * (average > 0.034 ? 0.68 : 0.84));
        if (next < ratio || !lowered) {
          lowered = true;
          ratio = next;
          apply(ratio, true);
        }
        return;
      }
      slow = 0;
      if (!lowered && ratio < best && ++calm >= 3) {
        calm = 0;
        ratio = Math.min(best, ratio + 0.25);
        apply(ratio, false);
      }
    }
  };
}

/** Lance `start` quand le navigateur a fini d'afficher la page : le texte et les boutons passent d'abord. */
export function whenIdle(start: () => void) {
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(start, { timeout: 1200 });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(start, 200);
  return () => window.clearTimeout(id);
}
