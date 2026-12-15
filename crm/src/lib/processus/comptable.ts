import type { Processus } from "./index";

/** Process comptable : facturer, encaisser, relancer, préparer le dossier du comptable. */
export const comptable: Processus = {
  slug: "comptable",
  titre: "Process comptable",
  resume: "Facturer chaque mois sans oubli, encaisser par prélèvement, relancer les retards et tenir un dossier clair pour le comptable.",
  statut: "ecrit",
  miseAJour: "2026-12-15",
  sections: [
    {
      titre: "1. Les règles fixes",
      blocs: [
        { type: "liste", items: [
          "Toutes les factures sont émises depuis le CRM, avec la TVA à 20 %.",
          "Une seule série de numéros, continue : F-2026-001, F-2026-002, etc. On ne change plus de série (demande du comptable).",
          "Le même numéro de facture partout : CRM, banque, outil du comptable.",
          "Mention sur chaque facture : aucun escompte pour paiement anticipé. Le relevé d'identité bancaire figure sur la facture.",
          "Paiement par prélèvement, sous 15 jours, toléré jusqu'à 20.",
          "La banque se consulte, mais aucun virement n'est préparé ni validé par un assistant ou un agent : seul Kevinh déplace de l'argent."
        ] }
      ]
    },
    {
      titre: "2. Le cycle du mois",
      blocs: [
        { type: "tableau", colonnes: ["Quand", "Quoi"], lignes: [
          ["Au fil du mois", "Chaque intervention ponctuelle terminée est facturée dans la semaine"],
          ["Fin de mois", "Factures des contrats mensuels (date exacte à confirmer par Kevinh : le 27 ou le 30)"],
          ["À l'échéance", "Prélèvement ; vérifier dans le CRM que chaque paiement est rapproché de sa facture"],
          ["Samedi et dimanche", "Créneau de Kevinh pour l'administratif, les factures et les relances de paiement"],
          ["Chaque mois", "Transmettre au comptable les factures émises, les factures fournisseurs et les relevés"]
        ] }
      ]
    },
    {
      titre: "3. Les relances de paiement",
      blocs: [
        { type: "liste", items: [
          "Une facture échue est relancée par écrit, signée du Service Facturation et Recouvrement, jamais au nom de Kevinh.",
          "Facture en retard : indemnité forfaitaire de 40 € et pénalités de retard au minimum légal.",
          "Prélèvement rejeté : 40 € de frais, prévus aux conditions générales de vente.",
          "Après plusieurs relances écrites sans réponse : appel de Kevinh, puis mise en demeure.",
          "On ne lance pas de nouvelle prestation ponctuelle pour un client qui a une facture en retard, sauf décision de Kevinh."
        ] }
      ]
    },
    {
      titre: "4. Les prestataires",
      blocs: [
        { type: "liste", items: [
          "Un indépendant est payé sur facture, pour ce qu'il a réellement fait.",
          "Pour les nettoyeurs de l'application : la facture est établie automatiquement à la demande de virement, avec leur SIRET, et arrive dans le CRM et dans la banque.",
          "Aucun paiement sans SIRET valide."
        ] }
      ]
    },
    {
      titre: "5. Ce qu'on suit",
      blocs: [
        { type: "tableau", colonnes: ["Indicateur", "Objectif"], lignes: [
          ["Chiffre d'affaires facturé sur l'année fiscale", "55 000 € hors taxe au 30 septembre 2027, à dépasser"],
          ["Factures en retard", "Zéro facture de plus de 30 jours"],
          ["Trésorerie", "Un matelas d'au moins 10 000 €"],
          ["Paiements non rapprochés", "Zéro en fin de mois"]
        ] }
      ]
    },
    {
      titre: "6. À compléter par Kevinh",
      blocs: [
        { type: "liste", items: [
          "La date exacte d'envoi des factures mensuelles.",
          "Le calendrier des relances (combien, à quels intervalles) avant la mise en demeure.",
          "Les dates de l'année fiscale, à confirmer avec le comptable.",
          "Les échéances de TVA et qui les prépare."
        ] }
      ]
    }
  ]
};
