import type { Processus } from "./index";

/** Process de développement de ProClean Empire (PCE) : décidé avec Kevinh le 15/12/2026. À réviser tous les 15 jours. */
export const developpement: Processus = {
  slug: "developpement",
  titre: "Process de développement",
  resume:
    "Où chercher les clients, dans quel ordre, avec quel rythme, et comment décider de continuer ou d'arrêter.",
  statut: "ecrit",
  miseAJour: "2026-12-15",
  sections: [
    {
      titre: "1. L'objectif",
      blocs: [
        {
          type: "texte",
          texte:
            "Signer 5 000 € hors taxe de nouveaux contrats mensuels chaque mois, et dépasser l'objectif de 55 000 € hors taxe de chiffre d'affaires sur l'année fiscale qui se termine en septembre 2027 (objectif fixé par Kevinh le 15/12/2026 ; l'année de référence est l'année fiscale, pas l'année civile). Facturé du 1er octobre au 15 décembre 2026 : environ 7 800 € hors taxe. Kevinh ne fait que de la vente : les prestations sont confiées à des indépendants du Val-d'Oise, et le marketing à une personne dédiée à partir de janvier.",
        },
        {
          type: "alerte",
          texte:
            "Le Airbnb reste en place (environ 40 % du chiffre d'affaires en octobre) mais passe au second plan : on le garde, on ne cherche plus à l'agrandir pour l'instant.",
        },
      ],
    },
    {
      titre: "2. Les trois cibles",
      blocs: [
        {
          type: "tableau",
          colonnes: ["Cible", "Rôle", "Pourquoi", "Où et comment"],
          lignes: [
            [
              "Entreprises locales : bureaux",
              "Cible principale",
              "Revenu récurrent, process écrit, références locales (SEA, IDF Recyclage)",
              "Téléphone le lundi, le mardi matin et le jeudi ; porte-à-porte zone Herblay une fois véhiculé",
            ],
            [
              "Entreprises locales : commerces",
              "Cible principale (même script que les bureaux)",
              "Même vente, zone Roissy / Goussainville / Aéroville avec SARB Optique comme référence",
              "Téléphone le lundi, le mardi matin et le jeudi ; porte-à-porte zone Roissy / Goussainville une fois véhiculé",
            ],
            [
              "Flottes de véhicules",
              "Test secondaire",
              "Peut rapporter plus par contrat, mais décideur et offre différents ; méthode et prix à confirmer",
              "Appels le lundi, à part des appels bureaux et commerces ; visites une fois véhiculé",
            ],
          ],
        },
      ],
    },
    {
      titre: "3. La règle de répartition",
      blocs: [
        {
          type: "liste",
          items: [
            "Environ 70 % du temps de prospection sur la cible principale, 30 % sur le test flottes, 0 % sur le reste.",
            "Une seule liste et un seul script pour bureaux et commerces.",
            "Une offre et un script à part pour les flottes, écrits avant le premier appel.",
            "On ne lance pas une quatrième cible tant que la revue ci-dessous n'a pas eu lieu.",
          ],
        },
      ],
    },
    {
      titre: "4. La revue (point de décision)",
      blocs: [
        {
          type: "texte",
          texte:
            "Après 2 semaines ou 30 contacts par cible (le premier des deux), on compare ce que chaque cible a donné.",
        },
        {
          type: "tableau",
          colonnes: ["À relever", "Où le trouver"],
          lignes: [
            [
              "Contacts joints (décideur au téléphone)",
              "CRM > Prospection (dernier appel)",
            ],
            [
              "Rendez-vous obtenus",
              "CRM > Prospection (prochain appel) et calendrier",
            ],
            ["Devis envoyés et montant mensuel proposé", "CRM > Devis"],
            ["Devis signés", "CRM > Devis / Contrats"],
          ],
        },
        {
          type: "liste",
          titre: "Décision",
          items: [
            "Une cible qui donne des rendez-vous : on la garde et on augmente sa part de temps.",
            "Une cible sans rendez-vous après 30 contacts : on la met en pause et on change l'offre ou le script avant de recommencer.",
            "Les flottes montent à 50 % seulement si le test donne au moins un contrat dont le montant mensuel dépasse celui d'un contrat bureaux.",
          ],
        },
      ],
    },
    {
      titre: "5. Le rythme de la semaine",
      blocs: [
        {
          type: "tableau",
          colonnes: ["Jour", "Bloc"],
          lignes: [
            [
              "Lundi",
              "Prospection téléphonique toute la journée : appels et rappels",
            ],
            [
              "Mardi",
              "Matin : prospection téléphonique (tant que Kevinh n'est pas véhiculé et qu'il manque des clients). Après-midi : formation et applications",
            ],
            [
              "Mercredi et vendredi",
              "Chaque créneau libre va à la prospection : porte-à-porte une fois véhiculé (bureaux et santé à Herblay, commerces à Roissy / Goussainville) ; en attendant, visites, devis, e-mails de suite et préparation des listes",
            ],
            [
              "Jeudi",
              "Prospection téléphonique : appels et rappels (après le dossier prioritaire du moment, par exemple Beaumont le 17/12)",
            ],
            [
              "Samedi et dimanche",
              "Administratif, factures et relances de paiement. Aucun appel de prospection",
            ],
          ],
        },
        {
          type: "texte",
          texte:
            "Les interventions chez les clients restent dans le calendrier « Planning interventions ProClean ». Les blocs de travail de Kevinh sont dans son calendrier principal.",
        },
      ],
    },
    {
      titre: "6. Les règles qui ne changent pas",
      blocs: [
        {
          type: "liste",
          items: [
            "Une prospection par zone où ProClean intervient déjà : la référence locale fait le premier argument.",
            "Chaque contact est saisi dans le CRM le jour même : sans trace, il n'existe pas pour la revue.",
            "Téléphone uniquement le lundi, le mardi matin et le jeudi, aucun autre jour. Le mardi matin s'arrête quand les clients sont assez nombreux et que le temps manque pour les servir (seuil à définir par Kevinh).",
            "Porte-à-porte seulement une fois véhiculé.",
            "Tous les créneaux libres de la semaine vont d'abord à la prospection, avant toute autre tâche.",
            "Kevinh présente lui-même chaque offre à ses clients, en rendez-vous : aucun devis n'est validé ni envoyé à sa place.",
            "Le terrain est la première formation : vendre, proposer, se tromper, corriger, signer.",
            "Les dates des ménages Airbnb ne se déplacent jamais ; les passages SEA et SARB ne se touchent pas.",
            "Tout nouveau client récurrent passe au prélèvement SEPA.",
          ],
        },
      ],
    },
    {
      titre: "7. Ce qui manque encore (à compléter)",
      blocs: [
        {
          type: "liste",
          items: [
            "Flottes : services vendus, prix par véhicule ou forfait, produits et matériel. Sans cela, pas de script ni de devis type.",
            "Segments « flotte » et « commerce » à créer dans la base prospects (aujourd'hui : entreprise, conciergerie, copropriété).",
            "Listes de prospects par cible, avec décideur, e-mail et téléphone remplis (aujourd'hui peu de contacts renseignés).",
            "Minimum mensuel visé par contrat pour chaque cible.",
          ],
        },
      ],
    },
  ],
};
