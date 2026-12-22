/** Documents commerciaux de ProClean Empire (plaquettes et diaporamas) : liens vers les versions en ligne. */
export type DocumentCommercial = {
  titre: string;
  cible: "Professionnels" | "Airbnb et conciergeries" | "Appels" | "Organisation interne";
  format: string;
  description: string;
  url: string;
};

export const MIS_A_JOUR = "2026-12-22";

export const DOCUMENTS_COMMERCIAUX: DocumentCommercial[] = [
  {
    titre: "Plaquette professionnels",
    cible: "Professionnels",
    format: "Plaquette, 4 pages A4 paysage",
    description:
      "Bureaux, commerces, vitres, autres prestations, preuves et contact. À télécharger en PDF pour l'imprimer ou la joindre à un mail.",
    url: "https://claude.ai/artifact/DjEH2h5mAeEQRpBXpZwJBZ",
  },
  {
    titre: "Diaporama professionnels",
    cible: "Professionnels",
    format: "Diaporama, 14 diapositives",
    description:
      "Pour les rendez-vous : bureaux, commerces, flotte de véhicules, véhicules au bureau, vitres, remise en état, questions à poser et prochaine étape.",
    url: "https://claude.ai/artifact/1uAJ7WKcz7GcjzFtwCiA2p",
  },
  {
    titre: "Plaquette Airbnb et conciergeries",
    cible: "Airbnb et conciergeries",
    format: "Plaquette, 2 pages A4 paysage",
    description:
      "Ménage entre deux voyageurs, linge, vidéo avant et après contrôlée par l'IA, suivi en direct, applications. Sans prix.",
    url: "https://claude.ai/artifact/KmwDZgZRXBAAYF363mFmTD",
  },
  {
    titre: "Diaporama Airbnb et conciergeries",
    cible: "Airbnb et conciergeries",
    format: "Diaporama, 10 diapositives",
    description:
      "Écrans des applications, déroulé d'un ménage, photos de logements, questions à poser aux hôtes.",
    url: "https://claude.ai/artifact/BG8XtDBizsja7NtdWoCe2m",
  },
  {
    titre: "Fiche d'appels",
    cible: "Appels",
    format: "Page de travail",
    description: "Discours d'appel et numéros à appeler pour la prospection.",
    url: "https://claude.ai/artifact/97nUvaP8cKKgvtGi3sAWsp",
  },
  {
    titre: "Tableau d'organisation 2027",
    cible: "Organisation interne",
    format: "Tableau blanc",
    description:
      "Pôles (Bureau, Conciergerie, Voiture, Personal branding, Application PCE), responsables, missions et objectifs de chiffre d'affaires. Base du plan 2027.",
    url: "https://claude.ai/artifact/JjoGzPKgRPJFWxMEbSqtj3",
  },
];
