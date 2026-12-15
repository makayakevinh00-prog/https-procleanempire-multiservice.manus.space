import type { Processus } from "./index";

/** Process nettoyage : à remettre à chaque intervenant avant sa première prestation. Source : guide du nettoyeur (notes de Kevinh, 13/11/2026). */
export const nettoyage: Processus = {
  slug: "nettoyage",
  titre: "Process nettoyage",
  resume: "Préparer, réaliser et contrôler une intervention chez un client professionnel, avec une fiche par site.",
  statut: "ecrit",
  miseAJour: "2026-12-15",
  sections: [
    {
      titre: "1. À qui s'adresse ce document",
      blocs: [
        { type: "texte", texte: "À toute personne qui réalise une prestation pour ProClean Empire : indépendant, renfort ou nouvel arrivant. Il se lit avant la première intervention et se garde sous la main." },
        { type: "alerte", texte: "Le client ne doit voir aucune différence selon la personne qui intervient : même heure, même méthode, même résultat." }
      ]
    },
    {
      titre: "2. Les dix règles, sur tous les sites",
      blocs: [
        { type: "liste", items: [
          "Arriver à l'heure prévue pour le client. Un retard se signale avant, jamais après.",
          "Faire le tour des locaux en arrivant, avant de commencer.",
          "Vérifier le stock : produit meubles, produit sols, produit toilettes, microfibres, sacs poubelle, liquide vaisselle. Signaler tout de suite un produit manquant ou un chiffon abîmé.",
          "Vider les poubelles en premier, dans les bons espaces de tri (cartons, sacs), et ramener le chariot utilisé.",
          "Méthode standard : dépoussiérer (meubles, étagères, tables), puis aspirer ou balayer, puis laver le sol en dernier.",
          "Toilettes et cuisine ou salle de repos : microfibre et produit dédiés, jamais le chiffon des bureaux.",
          "Changer les sacs après vidage et sortir les poubelles pleines au point de collecte extérieur.",
          "En partant : tout éteindre (lumières, appareils) et vérifier que rien n'est oublié.",
          "Toute anomalie chez le client (dégât, objet cassé) se signale immédiatement à ProClean Empire. On n'improvise jamais une réparation.",
          "Tout besoin en plus repéré chez le client (surface non prévue, demande hors contrat) se note et se signale : on ne le fait pas sans validation, c'est une prestation à proposer."
        ] }
      ]
    },
    {
      titre: "3. Fiche site : SEA et IDF Recyclage, Herblay-sur-Seine",
      blocs: [
        { type: "tableau", colonnes: ["Élément", "Détail"], lignes: [
          ["Type", "Nettoyage de bureaux. SEA et IDF Recyclage sont au même endroit et se font dans le même passage"],
          ["Jours et heure", "Mercredi et samedi, de 7 h à 9 h, jamais après"],
          ["Zones SEA", "Salle de repos (2 coins, partie commune, vestiaire), bureau du directeur et WC, bureau de la secrétaire et WC, salle de réunion"],
          ["Zones IDF Recyclage", "Bureaux de direction, salle de travail, WC (30 à 40 minutes)"],
          ["Point d'attention", "Graisse et huile moteur au sol, qui se retransportent en marchant : produit adapté à confirmer par Kevinh"]
        ] },
        { type: "liste", titre: "Déroulé", items: [
          "Dépoussiérer tables et surfaces.",
          "Balayer toutes les pièces, WC compris ; lavabos et WC avec microfibre et produit dédiés.",
          "Rassembler la saleté au centre de chaque pièce, ramasser, jeter (environ 15 minutes par pièce).",
          "Même méthode dans la salle des collaborateurs.",
          "Ramasser toutes les poubelles, changer les sacs, sortir dans la grande poubelle extérieure.",
          "Laver le sol de toutes les pièces en dernier."
        ] }
      ]
    },
    {
      titre: "4. Fiche site : The French Optical (SARB Optique), Aéroville",
      blocs: [
        { type: "tableau", colonnes: ["Élément", "Détail"], lignes: [
          ["Type", "Nettoyage de commerce : salle de vente, espace de stockage, WC, étagères ; bureaux selon le planning"],
          ["Jours et heure", "À confirmer par Kevinh : le planning actuel indique le mardi et le vendredi à 20 h, les notes de novembre indiquaient 7 h"],
          ["Durée", "1 h 30 à 2 h pour la partie commerce"],
          ["Point d'attention", "Sol en imitation parquet avec des traces de chaussures tenaces : produit adapté à confirmer par Kevinh"]
        ] },
        { type: "liste", titre: "Déroulé", items: [
          "Évaluer l'état général en arrivant et vérifier les produits dans les toilettes des collaborateurs.",
          "Commencer par la plus petite pièce ; bien faire le tapis d'entrée, c'est lui qui montre la saleté.",
          "Tables, dépoussiérage, balai, poubelles, puis lavage du sol.",
          "Étagères : une partie à chaque passage, en rotation. Une microfibre avec produit pour essuyer, une microfibre sèche pour finir.",
          "Terminer par un coup de propre sur le poste de surveillance."
        ] }
      ]
    },
    {
      titre: "5. Preuve et contrôle",
      blocs: [
        { type: "liste", items: [
          "Avant et après chaque prestation : photos ou film, pour le compte rendu remis au client.",
          "Suivi rapproché au début : passage de contrôle à la fin de chaque prestation.",
          "Ensuite : passages surprises pendant la prestation.",
          "Une reprise demandée par le client se fait au passage suivant au plus tard, et se signale."
        ] },
        { type: "alerte", texte: "On ne déplace jamais la date d'un ménage Airbnb, et on ne touche pas aux horaires des passages SEA et SARB : en cas d'empêchement, on prévient ProClean Empire, qui décide." }
      ]
    },
    {
      titre: "6. À compléter par Kevinh",
      blocs: [
        { type: "liste", items: [
          "Jours et heures exacts chez The French Optical.",
          "Produits retenus pour l'huile au sol (SEA) et pour le sol imitation parquet (SARB).",
          "Qui fournit le matériel et les produits à un indépendant.",
          "Accès, clés et codes de chaque site (communiqués à l'intervenant retenu, jamais écrits ici).",
          "Une fiche par nouveau client signé : jour, heure, zones, durée, déroulé."
        ] }
      ]
    }
  ]
};
