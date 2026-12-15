/** Process écrits de ProClean Empire. Le contenu vit dans le code du CRM : il reste avec l'outil et se versionne. */
export type Bloc =
  | { type: "texte"; texte: string }
  | { type: "liste"; titre?: string; items: string[] }
  | { type: "tableau"; titre?: string; colonnes: string[]; lignes: string[][] }
  | { type: "alerte"; texte: string };

export type Section = { titre: string; blocs: Bloc[] };

export type Processus = {
  slug: string;
  titre: string;
  resume: string;
  statut: "ecrit" | "a_ecrire";
  miseAJour: string;
  sections: Section[];
};

import { developpement } from "./developpement";
import { prospection } from "./prospection";

/** Les autres process (commercial, nettoyage, compta, marketing, administratif) s'ajoutent ici au fur et à mesure. */
const A_ECRIRE: Pick<Processus, "slug" | "titre" | "resume">[] = [
  {
    slug: "commercial",
    titre: "Process commercial",
    resume:
      "Prospecter, chiffrer, relancer, signer : bureaux, commerces, flottes.",
  },
  {
    slug: "nettoyage",
    titre: "Process nettoyage",
    resume:
      "Préparer, réaliser et contrôler une intervention, du film avant au film après.",
  },
  {
    slug: "comptable",
    titre: "Process comptable",
    resume: "Facturer, relancer, rapprocher, préparer le dossier du comptable.",
  },
  {
    slug: "marketing",
    titre: "Process marketing",
    resume: "Réseaux, fiche Google, avis, contenus.",
  },
  {
    slug: "administratif",
    titre: "Process administratif",
    resume: "Contrats, assurances, échéances, recrutement de prestataires.",
  },
];

export const PROCESSUS: Processus[] = [
  developpement,
  prospection,
  ...A_ECRIRE.map((p) => ({
    ...p,
    statut: "a_ecrire" as const,
    miseAJour: "",
    sections: [],
  })),
];

export const processusDe = (slug: string) =>
  PROCESSUS.find((p) => p.slug === slug);
