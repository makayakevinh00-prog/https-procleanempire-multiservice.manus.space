/** Changement de page : un squelette de la page apparaît tout de suite (titre, chiffres, liste) au lieu d'un grand logo qui masque tout. */
export default function Loading() {
  return (
    <div role="status" aria-label="Chargement de la page" className="space-y-6">
      <div className="space-y-2">
        <div className="pce-skeleton h-8 w-56 rounded-lg" />
        <div className="pce-skeleton h-4 w-80 max-w-full rounded-md" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="pce-skeleton h-24 rounded-2xl" />)}
      </div>
      <div className="space-y-2">
        {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="pce-skeleton h-12 rounded-xl" />)}
      </div>
    </div>
  );
}
