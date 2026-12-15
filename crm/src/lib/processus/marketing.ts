import type { Processus } from "./index";

/** Process marketing : confié à une personne dédiée à partir de janvier 2027. */
export const marketing: Processus = {
  slug: "marketing",
  titre: "Process marketing",
  resume: "Rendre ProClean Empire visible dans le Val-d'Oise et amener des demandes de devis, sans rien inventer.",
  statut: "ecrit",
  miseAJour: "2026-12-15",
  sections: [
    {
      titre: "1. La mission",
      blocs: [
        { type: "texte", texte: "Le marketing sert la vente : il fait connaître ProClean Empire auprès des bureaux, des commerces et des gestionnaires de flottes du Val-d'Oise, et il amène des demandes de devis. Une personne dédiée reprend ce process à partir de janvier ; Kevinh, lui, vend." },
        { type: "alerte", texte: "Phrase de présentation : nettoyage professionnel de bureaux, commerces et véhicules en Val-d'Oise (formule à valider par Kevinh). Le terme « facility services » n'est pas utilisé pour l'instant." }
      ]
    },
    {
      titre: "2. Les règles qui ne se discutent pas",
      blocs: [
        { type: "liste", items: [
          "De vraies photos et de vraies vidéos de prestations, jamais d'images fabriquées.",
          "Aucun faux avis, faux client, fausse adresse ou faux chiffre, nulle part.",
          "Aucun nom de client ni photo de ses locaux sans son accord.",
          "La charte graphique ProClean (couleurs, écriture, logo) sur tout ce qui est publié.",
          "Rien ne part au nom de Kevinh : les messages sont signés par le service qui les envoie."
        ] }
      ]
    },
    {
      titre: "3. Les canaux",
      blocs: [
        { type: "tableau", colonnes: ["Canal", "À quoi il sert", "Rythme"], lignes: [
          ["Fiche Google de l'entreprise", "Être trouvé sur « nettoyage bureaux » dans le Val-d'Oise ; recueillir les avis", "Une photo ou une nouveauté par semaine ; réponse à chaque avis"],
          ["Site procleanempire.com", "Pages par ville et par service, demande de devis en ligne", "Une amélioration par mois, validée avant mise en ligne"],
          ["Instagram @proclean_empire", "Avant / après, coulisses, preuves de sérieux", "Rythme à fixer par Kevinh"],
          ["TikTok @procleanempire", "Vidéos courtes de prestations", "Rythme à fixer par Kevinh"],
          ["Avis clients", "Demander un avis Google après chaque prestation réussie", "À chaque fin de chantier ponctuel, une fois par trimestre pour les contrats"]
        ] }
      ]
    },
    {
      titre: "4. Le lien avec la vente",
      blocs: [
        { type: "liste", items: [
          "Chaque demande arrivée par le site est traitée dans la journée et saisie dans le CRM.",
          "Les contenus suivent les cibles du moment : bureaux et commerces d'abord, flottes en test.",
          "Chaque nouveau contrat signé donne lieu à une demande de photo et d'avis, avec l'accord du client."
        ] }
      ]
    },
    {
      titre: "5. Ce qu'on mesure chaque mois",
      blocs: [
        { type: "liste", items: [
          "Demandes de devis reçues, et par quel canal.",
          "Nombre d'avis Google et note moyenne.",
          "Position sur les recherches locales suivies.",
          "Publications faites par rapport au rythme prévu."
        ] }
      ]
    },
    {
      titre: "6. À compléter par Kevinh",
      blocs: [
        { type: "liste", items: [
          "La phrase de présentation définitive.",
          "Le rythme de publication par réseau et qui valide avant publication.",
          "Le budget publicitaire, s'il y en a un.",
          "Les clients qui acceptent d'être cités ou filmés."
        ] }
      ]
    }
  ]
};
