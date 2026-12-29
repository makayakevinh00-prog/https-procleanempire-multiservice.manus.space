/** Qualité d'une capture (calculée dans le téléphone) : sert à garder l'image la plus nette du film et à prévenir quand il fait trop sombre. */
export function luma(rgba: Uint8ClampedArray): Float32Array {
  const out = new Float32Array(rgba.length / 4);
  for (let i = 0; i < out.length; i++) out[i] = 0.299 * rgba[i * 4]! + 0.587 * rgba[i * 4 + 1]! + 0.114 * rgba[i * 4 + 2]!;
  return out;
}

/** Netteté : variance du laplacien. Plus c'est grand, plus les contours sont nets ; 0 pour une image unie. */
export function sharpness(l: Float32Array, w: number, h: number): number {
  let sum = 0, sq = 0, n = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, v = 4 * l[i]! - l[i - 1]! - l[i + 1]! - l[i - w]! - l[i + w]!;
    sum += v; sq += v * v; n++;
  }
  return n ? sq / n - (sum / n) ** 2 : 0;
}

/** Lumière moyenne, de 0 (noir) à 255 (blanc). */
export const brightness = (l: Float32Array) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
export const TOO_DARK = 45;
