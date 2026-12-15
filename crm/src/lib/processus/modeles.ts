import type { ContractCategory } from "@/lib/contracts/clauses";

/** Modèles de contrats à consulter avant de les faire signer : mêmes clauses que les vrais contrats, champs à compléter laissés vides. */
export type Modele = { type: string; titre: string; pour: string; category?: ContractCategory };

export const MODELES: Modele[] = [
  { type: "bureaux", titre: "Contrat d'entretien : bureaux", pour: "Entreprises, cabinets, locaux professionnels", category: "bureaux" },
  { type: "commerce", titre: "Contrat d'entretien : commerce", pour: "Magasins, points de vente, hôtels", category: "commerce" },
  { type: "airbnb", titre: "Contrat : Airbnb et conciergerie", pour: "Propriétaires et conciergeries, ménage entre deux séjours", category: "airbnb" },
  { type: "sous-traitance", titre: "Contrat de sous-traitance", pour: "Indépendant qui réalise une prestation pour ProClean Empire" }
];

export const modeleDe = (type: string) => MODELES.find((m) => m.type === type);
