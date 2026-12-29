/** L'immeuble du logo en volume : deux rangées de barres, la bleue devant, la grise derrière. Décoratif, sans bibliothèque 3D. */
const FRONT = [9.4, 8.7, 8, 7.3, 6.6, 5.9, 5.2], BACK = [14, 13.3, 12.6, 11.9, 11.2, 10.5, 9.8, 9.1, 8.4];
const STEP = 0.86;

function Bar({ h, x, z, tone, i }: { h: number; x: number; z: number; tone: "bleu" | "gris"; i: number }) {
  return (
    <span className={`pce-tour-bar pce-tour-${tone}`} style={{ height: `${h}em`, left: `${x}em`, "--z": `${z}em`, animationDelay: `${i * 45}ms` } as React.CSSProperties}>
      <i /><i /><i /><i /><i />
    </span>
  );
}

export function Logo3D() {
  return (
    <div className="pce-tour" aria-hidden>
      <div className="pce-tour-look">
        <div className="pce-tour-turn">
          <span className="pce-tour-floor" />
          {BACK.map((h, i) => <Bar key={`b${i}`} h={h} x={3.6 + i * STEP} z={-1.5} tone="gris" i={i + 4} />)}
          {FRONT.map((h, i) => <Bar key={`f${i}`} h={h} x={i * STEP} z={1.5} tone="bleu" i={i} />)}
        </div>
      </div>
    </div>
  );
}
