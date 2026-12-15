import type { Processus } from "./index";

/** Process devis et signature : de la visite au contrat signé. */
export const devisSignature: Processus = {
  slug: "devis-signature",
  titre: "Process devis et signature",
  resume: "Chiffrer après la visite, présenter l'offre, faire signer et lancer le contrat.",
  statut: "ecrit",
  miseAJour: "2026-12-15",
  sections: [
    {
      titre: "1. Le principe",
      blocs: [
        { type: "texte", texte: "Un devis se prépare dans le CRM, jamais dans Qonto. Kevinh présente lui-même chaque offre au client, en rendez-vous : aucun devis n'est validé ni envoyé à sa place." },
        { type: "alerte", texte: "Un devis en brouillon ne rapporte rien. Chaque brouillon a une date de présentation, ou il est supprimé." }
      ]
    },
    {
      titre: "2. Les étapes",
      blocs: [
        { type: "tableau", colonnes: ["Étape", "Ce qu'on fait", "Délai"], lignes: [
          ["Visite", "Relever surfaces, sols, sanitaires, vitres, fréquence, créneau, accès, décideur", "Le jour du rendez-vous"],
          ["Chiffrage", "Créer le devis dans le CRM à partir du catalogue ; noter les hypothèses dans le devis", "Le jour même ou le lendemain"],
          ["Présentation", "Rendez-vous ou appel de Kevinh avec le client ; proposer deux options quand c'est possible", "Dans la semaine"],
          ["Envoi", "Envoyer depuis le CRM et vérifier que la date d'envoi est renseignée", "Le jour de la présentation"],
          ["Relance", "Appel au prochain créneau d'appel, environ 7 jours après", "Lundi, mardi matin ou jeudi"],
          ["Signature", "Devis accepté, puis contrat et mandat de prélèvement", "Avant le premier passage"]
        ] }
      ]
    },
    {
      titre: "3. Ce que contient un bon devis",
      blocs: [
        { type: "liste", items: [
          "Le périmètre exact : zones, tâches, fréquence, jours et heures.",
          "Ce qui est inclus (produits, matériel, déplacement, photos et compte rendu) et ce qui ne l'est pas.",
          "Le prix hors taxe et toutes taxes comprises, TVA à 20 %.",
          "Le paiement par prélèvement : le mot virement n'apparaît plus dans les devis.",
          "Pour un contrat récurrent : le paiement annuel d'avance proposé en option, jamais imposé.",
          "La durée d'engagement et les conditions générales de vente jointes."
        ] }
      ]
    },
    {
      titre: "4. Après la signature",
      blocs: [
        { type: "liste", items: [
          "Créer le contrat dans le CRM à partir du contrat type, avec une date de fin précise.",
          "Faire signer le mandat de prélèvement et choisir la date de prélèvement avec le client.",
          "Créer la fiche du site pour le process nettoyage (jour, heure, zones, déroulé).",
          "Planifier les passages dans le calendrier des interventions.",
          "Affecter l'intervenant et lui remettre le process nettoyage."
        ] }
      ]
    },
    {
      titre: "5. À compléter par Kevinh",
      blocs: [
        { type: "liste", items: [
          "Le mode de calcul du prix : au mètre carré, au forfait par passage ou à l'heure.",
          "Le prix plancher par passage et par mois.",
          "Les remises autorisées et qui peut les accorder.",
          "Le nombre de relances avant d'abandonner un devis."
        ] }
      ]
    }
  ]
};
