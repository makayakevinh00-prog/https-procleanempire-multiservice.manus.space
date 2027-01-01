/** Un formulaire rempli (l'équivalent de FormData pour les actions du site). */
export class Formulaire {
  private l: [string, any][] = [];
  /** « new FormData(formulaire) » : reprend ce que la personne a rempli. */
  constructor(source?: unknown) { if (source instanceof Formulaire) this.l = [...source.l]; }
  reset() { /* les champs se vident quand la page se relit */ }
  querySelector() { return null; }
  append(k: string, v: any) { this.l.push([k, v]); }
  set(k: string, v: any) { this.l = this.l.filter(([n]) => n !== k); this.l.push([k, v]); }
  get(k: string) { return this.l.find(([n]) => n === k)?.[1] ?? null; }
  getAll(k: string) { return this.l.filter(([n]) => n === k).map(([, v]) => v); }
  has(k: string) { return this.l.some(([n]) => n === k); }
  entries() { return this.l[Symbol.iterator](); }
}
