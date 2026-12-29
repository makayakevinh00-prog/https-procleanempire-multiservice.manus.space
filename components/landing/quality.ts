/**
 * La netteté passe avant l'effet : on part de la définition de l'écran (2 au plus) et on mesure la durée réelle des images.
 * Trop lent : on simplifie le relief, puis on descend jusqu'à 1,5 au plus bas ; si cela ne suffit pas, `giveUp` rend la photo simple, toujours nette.
 */
export function createGovernor(apply: (ratio: number) => void, giveUp: () => void) {
  const best = Math.min(window.devicePixelRatio || 1, 2);
  const floor = Math.min(best, 1.5);
  let ratio = best;
  let frames = 0;
  let total = 0;
  let slow = 0;
  let simplified = false;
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
      if (average <= 0.024) {
        slow = 0;
        return;
      }
      if (++slow < 2) return; // un à-coup isolé ne suffit pas
      slow = 0;
      if (simplified && ratio <= floor) return giveUp();
      simplified = true;
      ratio = floor;
      apply(ratio);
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
