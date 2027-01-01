/** Couleur de marque lisible avec du texte blanc : on fonce tant que le contraste est insuffisant (4,5 : seuil d'accessibilité). */
export function readable(hex: string): string {
  const lum = (h: string) => { const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0]! + 0.7152 * v[1]! + 0.0722 * v[2]!; };
  let h = /^#[0-9a-f]{6}$/i.test(hex) ? hex.toLowerCase() : "#1d6fe0";
  for (let i = 0; i < 12 && 1.05 / (lum(h) + 0.05) < 4.5; i++) h = "#" + [1, 3, 5].map((k) => Math.round(parseInt(h.slice(k, k + 2), 16) * 0.88).toString(16).padStart(2, "0")).join("");
  return h;
}
