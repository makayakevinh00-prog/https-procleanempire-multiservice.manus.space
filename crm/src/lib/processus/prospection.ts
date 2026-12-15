import type { Processus } from "./index";

/** Process de prospection : bureaux et commerces (cible principale). Rédigé le 15/12/2026 ; points « à confirmer » à valider par Kevinh. */
export const prospection: Processus = {
  slug: "prospection",
  titre: "Process de prospection",
  resume:
    "Trouver, contacter, rencontrer et relancer des bureaux et des commerces, avec le CRM comme seule mémoire.",
  statut: "ecrit",
  miseAJour: "2026-12-15",
  sections: [
    {
      titre: "1. À qui on s'adresse",
      blocs: [
        {
          type: "texte",
          texte:
            "Cible principale : les bureaux (dont santé et cabinets) et les commerces. Même liste, même script. Les flottes de véhicules sont un test à part, avec leur propre process à écrire.",
        },
        {
          type: "liste",
          titre: "Un prospect vaut l'appel si",
          items: [
            "il est dans une zone où ProClean intervient déjà ou à moins d'un trajet raisonnable d'un client existant ;",
            "on peut joindre la personne qui décide (gérant, responsable d'agence, office manager), pas seulement l'accueil ;",
            "le contrat peut atteindre un minimum mensuel (à confirmer par Kevinh : montant en euros par mois, hors taxe) ;",
            "il n'est pas déjà dans le CRM avec un résultat « Pas intéressé » ou « Faux numéro ».",
          ],
        },
      ],
    },
    {
      titre: "2. Préparer la liste du jour",
      blocs: [
        {
          type: "tableau",
          colonnes: ["Quand", "Quoi", "Ce qu'on prépare la veille"],
          lignes: [
            [
              "Lundi, toute la journée",
              "Appels bureaux, santé et commerces, plus les rappels",
              "Une liste d'appels du jour avec nom, téléphone, décideur si connu (nombre par jour à fixer par Kevinh)",
            ],
            [
              "Jeudi",
              "Appels et rappels, après le dossier prioritaire du moment s'il y en a un",
              "Même liste que le lundi",
            ],
            [
              "Mardi matin",
              "Appels, tant que Kevinh n'est pas véhiculé et qu'il manque des clients",
              "Même liste que le lundi",
            ],
            [
              "Mercredi et vendredi, créneaux libres, une fois véhiculé",
              "Porte-à-porte : bureaux et santé zone Herblay, commerces et hôtels zone Roissy / Goussainville / Aéroville",
              "Un circuit par zone, avec SARB Optique comme référence locale",
            ],
            [
              "Test flottes",
              "Appels le lundi, visites une fois véhiculé",
              "À définir quand l'offre flottes est écrite",
            ],
          ],
        },
        {
          type: "liste",
          titre:
            "Pour chaque fiche, renseigner dans le CRM (Clients & contrats > Prospection)",
          items: [
            "type de structure (segment) : entreprise pour les bureaux et commerces ;",
            "nom du décideur et sa fonction si on les connaît ;",
            "téléphone ; e-mail si on l'a ;",
            "ville et adresse, pour tenir la zone du jour.",
          ],
        },
        {
          type: "alerte",
          texte:
            "Aujourd'hui peu de fiches ont un décideur, un e-mail ou une fonction. Compléter une fiche avant de l'appeler fait gagner du temps au premier contact.",
        },
      ],
    },
    {
      titre: "3. Le premier contact",
      blocs: [
        {
          type: "liste",
          titre: "Déroulé d'un appel (environ 2 minutes)",
          items: [
            "Se présenter en une phrase : ProClean Empire, nettoyage professionnel en Val-d'Oise.",
            "Donner la preuve locale : « On entretient déjà des locaux à côté de chez vous » (SEA, IDF Recyclage, SARB Optique selon la zone ; à confirmer par Kevinh pour ce qu'on peut citer).",
            "Poser une question ouverte : qui s'occupe du nettoyage aujourd'hui, et est-ce que ça se passe bien ?",
            "Si la personne a un prestataire : ne pas dénigrer, demander quand le contrat se renouvelle et noter la date.",
            "Proposer un rendez-vous court sur place pour voir les locaux et chiffrer, pas un prix par téléphone.",
          ],
        },
        {
          type: "texte",
          texte:
            "Le pitch exact et le script mot à mot sont à écrire avec Kevinh : c'est lui qui connaît ce qui fonctionne à l'oral.",
        },
      ],
    },
    {
      titre: "4. Saisir le résultat dans le CRM, tout de suite",
      blocs: [
        {
          type: "tableau",
          colonnes: ["Résultat de l'appel", "Ce qu'on fait ensuite"],
          lignes: [
            [
              "Pas de réponse",
              "Rappeler au prochain créneau d'appel (lundi, mardi matin ou jeudi)",
            ],
            [
              "Répondeur : message laissé",
              "Rappeler au prochain créneau d'appel",
            ],
            [
              "À rappeler plus tard",
              "Choisir une date précise, un lundi, un mardi matin ou un jeudi",
            ],
            [
              "Intéressé",
              "Proposer un rendez-vous ; envoyer un mail de suite le jour même",
            ],
            [
              "Rendez-vous pris",
              "Mettre le rendez-vous au calendrier ; préparer la visite",
            ],
            [
              "A déjà un prestataire",
              "Noter la date de renouvellement ; rappel un mois avant",
            ],
            ["Pas intéressé / Faux numéro", "Fermer la fiche : plus de rappel"],
          ],
        },
        {
          type: "alerte",
          texte:
            "Un appel non saisi n'existe pas pour la revue des 30 contacts. Saisir le résultat avant de passer au suivant.",
        },
      ],
    },
    {
      titre: "5. La visite et le devis",
      blocs: [
        {
          type: "liste",
          titre: "Sur place, relever",
          items: [
            "surface, nombre de pièces, type de sols, sanitaires, vitres ;",
            "fréquence souhaitée et créneau possible (avant ouverture, après fermeture) ;",
            "accès, clés ou badges, consignes particulières, produits ou matériel à prévoir ;",
            "qui signe et à quelle échéance on peut avoir une réponse.",
          ],
        },
        {
          type: "liste",
          titre: "Après la visite",
          items: [
            "Créer le devis dans le CRM (jamais dans Qonto), au plus tard le lendemain.",
            "Envoyer le devis et renseigner la date d'envoi le jour même, sinon le délai de réponse ne se mesure pas.",
            "Planifier la relance téléphonique au prochain créneau d'appel, environ 7 jours après l'envoi.",
          ],
        },
        {
          type: "texte",
          texte:
            "Pour le calcul du prix (au m², au forfait par passage, à l'heure) : à confirmer par Kevinh après sa formation chiffrage du 22/12.",
        },
      ],
    },
    {
      titre: "6. Les relances",
      blocs: [
        {
          type: "liste",
          items: [
            "Les appels de relance se font le lundi, le mardi matin et le jeudi seulement. Les e-mails de relance peuvent partir un autre jour (à confirmer par Kevinh).",
            "Après un devis envoyé : une relance à environ 7 jours, une deuxième à environ 15 jours (à confirmer par Kevinh).",
            "Après deux relances sans réponse : dernière tentative par e-mail, puis la fiche passe en rappel dans un mois.",
            "Un devis signé devient un contrat : prélèvement SEPA pour tout nouveau client récurrent.",
          ],
        },
      ],
    },
    {
      titre: "7. Ce qu'on mesure",
      blocs: [
        {
          type: "tableau",
          colonnes: ["Indicateur", "Source dans le CRM"],
          lignes: [
            ["Appels passés par jour", "Prospection : dernier appel"],
            [
              "Décideurs joints",
              "Résultats autres que « Pas de réponse » et « Répondeur »",
            ],
            ["Rendez-vous pris", "Résultat « Rendez-vous pris »"],
            ["Devis envoyés et montant mensuel", "Devis"],
            ["Devis signés", "Devis, Contrats"],
          ],
        },
        {
          type: "texte",
          texte:
            "La revue a lieu après 2 semaines ou 30 contacts par cible, voir le process de développement.",
        },
      ],
    },
    {
      titre: "8. À compléter par Kevinh",
      blocs: [
        {
          type: "liste",
          items: [
            "Le pitch en deux phrases et le script d'appel.",
            "Le minimum mensuel qui rend un contrat intéressant.",
            "Les références qu'on peut citer et à quelles conditions.",
            "Le mode de calcul du prix et les délais de relance définitifs.",
          ],
        },
      ],
    },
  ],
};
