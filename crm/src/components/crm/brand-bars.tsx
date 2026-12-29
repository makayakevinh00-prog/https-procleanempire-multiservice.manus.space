/** Les barres inclinées du logo, en filigrane : la signature visuelle de l'entreprise. Décoratif. */
const LEFT = [86, 97, 108, 119, 130, 141, 152], RIGHT = [8, 19, 30, 41, 52, 63, 74, 85, 96];

export function BrandBars({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 176 240" preserveAspectRatio="xMaxYMax meet" className={className} aria-hidden fill="currentColor">
      {[...LEFT, ...RIGHT].map((top, i) => (
        <path key={i} className="pce-bar" style={{ animationDelay: `${i * 45}ms` }} d={`M${i * 11} ${top} l5 7 V240 h-5 Z`} />
      ))}
    </svg>
  );
}
