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
import { devisSignature } from "./devis";
import { nettoyage } from "./nettoyage";
import { comptable } from "./comptable";
import { marketing } from "./marketing";
import { administratif } from "./administratif";

/** Ordre d'affichage : de la stratégie à la vente, puis l'exécution et la gestion. */
export const PROCESSUS: Processus[] = [developpement, prospection, devisSignature, nettoyage, comptable, marketing, administratif];

export const processusDe = (slug: string) => PROCESSUS.find((p) => p.slug === slug);
