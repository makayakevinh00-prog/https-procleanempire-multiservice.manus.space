import type { Processus } from "./index";

/** Process administratif : contrats, prestataires, documents, courrier. */
export const administratif: Processus = {
  slug: "administratif",
  titre: "Process administratif",
  resume: "Contrats clients, recrutement et suivi des indépendants, documents obligatoires, courrier et échéances.",
  statut: "ecrit",
  miseAJour: "2026-12-15",
  sections: [
    {
      titre: "1. Les contrats clients",
      blocs: [
        { type: "liste", items: [
          "Tout client récurrent signe le contrat type ProClean, généré depuis le CRM, avec les conditions générales de vente.",
          "Durée : 12 mois. Renouvellement par périodes de 24 mois. Indemnité de non-débauchage : 3 mois.",
          "Le contrat signé est rangé dans le dossier du client dans le CRM, avec une date de fin précise.",
          "Annulation d'un ménage : gratuite jusqu'à 8 heures avant.",
          "Trois mois avant la fin d'un contrat : rendez-vous de Kevinh avec le client pour le renouveler."
        ] }
      ]
    },
    {
      titre: "2. Recruter un indépendant",
      blocs: [
        { type: "tableau", colonnes: ["Étape", "Ce qu'on fait"], lignes: [
          ["Annonce", "Publiée sur les sites d'emploi et les groupes locaux, sans nom de client ; candidatures à contact@procleanempire.com"],
          ["Présélection", "Six questions : SIRET, disponibilités, commune et transport, expérience, matériel, date de démarrage"],
          ["Essai", "Un passage rémunéré, accompagné, sur un site réel"],
          ["Dossier", "Numéro SIRET vérifié, attestation de vigilance URSSAF, assurance responsabilité civile professionnelle si exigée"],
          ["Contrat", "Contrat de sous-traitance généré depuis le CRM (page Recrutement)"],
          ["Démarrage", "Remise du process nettoyage et de la fiche du site ; suivi rapproché les premières semaines"]
        ] },
        { type: "alerte", texte: "Un indépendant reste indépendant : rémunération au passage ou au forfait plutôt qu'à l'heure, pas d'exclusivité, liberté d'organisation. Tout doute sur le statut se voit avec le comptable avant de signer." }
      ]
    },
    {
      titre: "3. Les documents à tenir à jour",
      blocs: [
        { type: "liste", items: [
          "Attestation de vigilance URSSAF de chaque indépendant, à redemander tous les six mois dès que le seuil légal de 5 000 € hors taxe par an est atteint, et dès le départ par précaution.",
          "Assurance responsabilité civile professionnelle de ProClean Empire et sa date d'échéance.",
          "Extrait d'immatriculation de la société, attestations fiscales et sociales, pour les appels d'offres.",
          "Mandats de prélèvement signés par les clients."
        ] }
      ]
    },
    {
      titre: "4. Le courrier et les messages",
      blocs: [
        { type: "liste", items: [
          "La boîte de réception se vide chaque jour : un message lu est rangé dans le dossier du client, du prospect, du fournisseur ou du candidat.",
          "Une demande de devis reste dans la boîte de réception tant qu'elle n'est pas traitée.",
          "Aucun message n'est envoyé à un client s'il manque une information (adresse, date, montant) : on vérifie d'abord.",
          "Les invitations de calendrier envoyées aux clients ne mentionnent jamais les prix.",
          "Les messages généraux sont signés par le service : Service Facturation et Recouvrement, Service RH, etc."
        ] }
      ]
    },
    {
      titre: "5. Les calendriers",
      blocs: [
        { type: "liste", items: [
          "Les interventions chez les clients sont dans le calendrier « Planning interventions ProClean ».",
          "Les rendez-vous et blocs de travail de Kevinh sont dans son calendrier principal.",
          "Le week-end est le créneau de Kevinh pour l'administratif, les factures et les relances."
        ] }
      ]
    },
    {
      titre: "6. À compléter par Kevinh",
      blocs: [
        { type: "liste", items: [
          "La liste des échéances de l'année (assurance, impôts, renouvellements de contrats) avec leurs dates.",
          "Qui fournit le matériel et les produits aux indépendants.",
          "L'assurance exigée ou non d'un indépendant.",
          "La rémunération type d'un indépendant par site (au passage ou au forfait)."
        ] }
      ]
    }
  ]
};
