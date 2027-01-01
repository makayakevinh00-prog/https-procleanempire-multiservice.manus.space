import { STANDALONE_PAGES } from "./standalone-pages";
import { getNavLinks } from "@/lib/i18n";
export type Service = {
  slug: string;
  title: string;
  shortDescription: string;
  detailedDescription: string;
  sectors: string[];
  benefits: string[];
};

export const trustProofs = [
  { label: "Sites entretenus", value: "+70" },
  { label: "Interventions réalisées / mois", value: "+450" },
  { label: "Note Google", value: "4,9/5" },
  { label: "Avis vérifiés", value: "+55" },
  { label: "Zone d'intervention", value: "Toute l'Île-de-France" },
  { label: "Assurance", value: "RC Pro incluse" }
];

export const methodSteps = [
  {
    step: "01",
    title: "Audit téléphonique",
    description:
      "Nous clarifions vos contraintes d'exploitation, vos priorités et vos horaires d'ouverture."
  },
  {
    step: "02",
    title: "Visite technique",
    description:
      "Un responsable se déplace pour cadrer les surfaces, les accès et les points sensibles."
  },
  {
    step: "03",
    title: "Devis détaillé",
    description:
      "Vous recevez une proposition claire, avec périmètre, fréquence et engagements mesurables."
  },
  {
    step: "04",
    title: "Déploiement",
    description:
      "Mise en place organisée avec une équipe dédiée, briefée selon vos standards."
  },
  {
    step: "05",
    title: "Contrôle qualité",
    description:
      "Des points de contrôle réguliers garantissent un niveau constant dans le temps."
  },
  {
    step: "06",
    title: "Suivi régulier",
    description:
      "Un interlocuteur unique ajuste le dispositif dès que vos besoins évoluent."
  }
];

export const faqs = [
  {
    question: "Sous quel délai répondez-vous ?",
    answer:
      "Demandes reçues 7j/7. Réponse sous 24 h pendant les horaires de traitement (7j/7, 8h–18h). Interventions possibles tôt le matin, en soirée et le week-end selon la prestation et le planning."
  },
  {
    question: "En combien de temps pouvez-vous démarrer une prestation ?",
    answer:
      "Nous pouvons intervenir sous 24 à 48 heures en Île-de-France après validation du devis."
  },
  {
    question: "Intervenez-vous en dehors des horaires d'ouverture ?",
    answer:
      "Oui, nos équipes peuvent intervenir tôt le matin, en soirée, de nuit ou le week-end afin de limiter l'impact sur votre activité."
  },
  {
    question: "Proposez-vous des contrats d'entretien ?",
    answer:
      "Oui, nous élaborons des contrats personnalisés selon vos besoins, la fréquence souhaitée et les contraintes de votre site."
  },
  {
    question: "Quels types de sites prenez-vous en charge ?",
    answer:
      "Bureaux, hôtels, restaurants, commerces, cabinets, copropriétés, entrepôts et autres établissements professionnels."
  },
  {
    question: "Comment assurez-vous le suivi qualité ?",
    answer:
      "Nous contrôlons régulièrement les passages à partir de la liste de tâches fixée avec vous. Si une zone est mal faite, nous repassons sans frais."
  },
  {
    question: "Utilisez-vous des produits et protocoles professionnels ?",
    answer:
      "Oui, nous utilisons des produits et protocoles adaptés aux surfaces et aux exigences d'hygiène de chaque environnement."
  },
  {
    question: "Travaillez-vous avec de la sous-traitance ?",
    answer:
      "Nous préférons travailler avec nos propres équipes, pour garder la même qualité d'un passage à l'autre."
  },
  {
    question: "Pouvez-vous prendre en charge plusieurs sites ?",
    answer:
      "Oui. Vous gardez un seul interlocuteur et une seule facture pour l'ensemble de vos sites."
  },
  {
    question: "Proposez-vous des interventions ponctuelles ?",
    answer:
      "Oui, nous réalisons des interventions ponctuelles : remise en état, fin de chantier, reprise de site."
  },
  {
    question: "Comment obtenir un devis ?",
    answer:
      "Décrivez votre besoin via le formulaire de devis ou échangez directement avec un conseiller. Nous venons voir vos locaux gratuitement, puis vous recevez un prix fixe."
  }
];

export const services: Service[] = [
  {
    slug: "nettoyage-automobile",
    title: "Nettoyage de véhicules de société",
    shortDescription: "Voitures, utilitaires et véhicules de direction nettoyés sur votre parking, sans immobiliser vos collaborateurs.",
    detailedDescription: "Nous venons avec le matériel, sur votre site. Vous nous donnez le planning de disponibilité des véhicules, nous les traitons les uns après les autres.",
    sectors: ["Flottes d'entreprise", "Concessions", "Véhicules de direction"],
    benefits: ["Aspiration, tapis et coffre", "Sièges en tissu lavés à l'injecteur-extracteur", "Cuirs nettoyés et nourris", "Tableau de bord, vitres et carrosserie"]
  },
  {
    slug: "nettoyage-bureaux",
    title: "Nettoyage de bureaux",
    shortDescription: "Des bureaux prêts avant l'arrivée de vos équipes, à la fréquence que vous fixez.",
    detailedDescription: "Nous passons tôt le matin, en soirée ou le week-end, hors de vos heures de travail. La liste des tâches est fixée avec vous, et suivie à chaque passage.",
    sectors: ["PME", "Cabinets", "Agences", "Espaces de coworking"],
    benefits: ["Postes de travail et points de contact", "Sols aspirés et lavés", "Sanitaires et espace cuisine", "Poubelles et consommables"]
  },
  {
    slug: "nettoyage-commerces",
    title: "Nettoyage de commerces",
    shortDescription: "Une surface de vente nette avant chaque ouverture, pour que vos clients ne voient que vos produits.",
    detailedDescription: "Nous intervenons avant l'ouverture ou après la fermeture. Vitrine, présentoirs, cabines et réserve : vous choisissez ce qui est fait chaque jour et ce qui l'est chaque semaine.",
    sectors: ["Boutiques", "Agences", "Showrooms"],
    benefits: ["Vitrine et portes vitrées", "Présentoirs, étagères et comptoir", "Sols de la surface de vente", "Cabines, réserve et sanitaires"]
  },
  {
    slug: "nettoyage-restaurants",
    title: "Nettoyage de restaurants",
    shortDescription: "Une salle, des sanitaires et des sols propres avant chaque service.",
    detailedDescription: "Nous calons nos passages entre vos services ou après la fermeture. Votre équipe se concentre sur la cuisine et la salle, nous nous occupons du reste.",
    sectors: ["Restaurants", "Brasseries", "Traiteurs"],
    benefits: ["Salle, tables et assises", "Sols dégraissés", "Sanitaires désinfectés", "Vitrine et entrée"]
  },
  {
    slug: "nettoyage-hotels",
    title: "Nettoyage d'hôtels",
    shortDescription: "Des chambres et des espaces communs prêts pour l'arrivée de vos clients.",
    detailedDescription: "Nous suivons votre planning de départs et d'arrivées. Chaque chambre est contrôlée avant d'être rendue, et vous êtes prévenu si quelque chose manque ou est abîmé.",
    sectors: ["Hôtels", "Résidences", "Appart'hôtels"],
    benefits: ["Chambres et salles de bain", "Réception et salons", "Couloirs, escaliers et ascenseurs", "Sanitaires communs"]
  },
  {
    slug: "nettoyage-vitrerie",
    title: "Nettoyage de vitres et vitrines",
    shortDescription: "Des vitres sans trace, à l'intérieur comme à l'extérieur.",
    detailedDescription: "Nous lavons à la raclette et essuyons à la microfibre. La fréquence dépend de l'exposition : une vitrine sur rue demande plus de passages qu'une fenêtre sur cour.",
    sectors: ["Commerces", "Bureaux", "Hôtels"],
    benefits: ["Vitrines et portes d'entrée", "Fenêtres, cadres et rebords", "Cloisons vitrées de bureaux", "Miroirs"]
  },
  {
    slug: "desinfection",
    title: "Désinfection de locaux professionnels",
    shortDescription: "Les surfaces que tout le monde touche, désinfectées avec les bons produits et le bon temps de pose.",
    detailedDescription: "Poignées, interrupteurs, sanitaires, comptoirs : nous traitons d'abord les points de contact. L'intervention peut être ponctuelle ou ajoutée à votre entretien régulier.",
    sectors: ["Cabinets médicaux", "Bureaux", "Commerces", "Accueil du public"],
    benefits: ["Sanitaires complets", "Poignées, rampes et interrupteurs", "Comptoirs, tables et postes partagés", "Produits adaptés à chaque surface"]
  },
  {
    slug: "parties-communes",
    title: "Nettoyage des parties communes",
    shortDescription: "Des halls et des escaliers propres, que vos résidents et visiteurs remarquent dès l'entrée.",
    detailedDescription: "Syndic, gestionnaire ou propriétaire d'immeuble : nous fixons avec vous les jours de passage et les tâches, puis vous gardez le même interlocuteur.",
    sectors: ["Copropriétés", "Immeubles de bureaux", "Résidences gérées"],
    benefits: ["Hall, portes vitrées et boîtes aux lettres", "Escaliers, paliers et rampes", "Ascenseurs et miroirs", "Local poubelles"]
  },
  {
    slug: "entretien-regulier",
    title: "Contrat d'entretien régulier",
    shortDescription: "Des passages fixes, une liste de tâches claire et une seule facture par mois.",
    detailedDescription: "Nous visitons vos locaux, puis nous écrivons ensemble ce qui est fait à chaque passage. Si votre activité change, le contrat s'ajuste.",
    sectors: ["PME", "Espaces de coworking", "Réseaux de commerces", "Cabinets"],
    benefits: ["Jours et horaires fixés avec vous", "Liste de tâches par pièce", "Un seul interlocuteur", "Une facture mensuelle"]
  },
  {
    slug: "apres-chantier",
    title: "Nettoyage après travaux",
    shortDescription: "Un local débarrassé de la poussière et des traces de chantier, prêt à être livré ou ouvert.",
    detailedDescription: "Nous passons après le départ des artisans. La poussière fine se dépose plusieurs fois : nous traitons du haut vers le bas, et nous finissons par les sols.",
    sectors: ["Bureaux", "Commerces", "Promoteurs et artisans"],
    benefits: ["Dépoussiérage des murs, plinthes et luminaires", "Traces de colle, peinture et enduit", "Vitres et cadres", "Lavage final des sols"]
  },
  {
    slug: "remise-en-etat",
    title: "Remise en état de locaux",
    shortDescription: "Un grand nettoyage pour repartir sur de bonnes bases, avant une remise des clés ou une reprise de local.",
    detailedDescription: "Départ de locataire, local fermé depuis longtemps, entretien laissé de côté : nous venons voir l'état réel avant de vous donner un prix fixe.",
    sectors: ["Bailleurs", "Agences immobilières", "Entreprises", "Commerces"],
    benefits: ["Sols décapés ou lavés en profondeur", "Cuisine et sanitaires détartrés", "Textiles et moquettes", "Vitres, placards et recoins"]
  }
];

export const navLinks = getNavLinks("fr");

/** Services qui ont leur propre page à la racine (/slug) : canonique et plan du site pointent vers elle. */
/** Lien vers la page principale d'une prestation (évite deux URL concurrentes). */
export function serviceHref(slug: string) {
  return STANDALONE_PAGES.has(slug) ? `/${slug}` : `/services/${slug}`;
}

export { STANDALONE_PAGES } from "./standalone-pages";

