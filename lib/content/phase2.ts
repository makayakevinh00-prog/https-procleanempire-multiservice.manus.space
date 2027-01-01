export type GalleryCategory = "Locaux" | "Locations" | "Véhicules" | "Aviation";

export type GalleryItem = { category: GalleryCategory; title: string; image: string; alt: string; position?: string };

const M = "/media/photos";

export const galleryItems: GalleryItem[] = [
  { category: "Locaux", title: "Vitrine de boutique", image: `${M}/visite/vitrine.webp`, alt: "Un intervenant nettoie les étagères en verre d'une vitrine" },
  { category: "Aviation", title: "Tableau de bord d'avion", image: `${M}/visite/avion.webp`, alt: "Mains gantées essuyant un tableau de bord d'avion à la microfibre" },
  { category: "Locations", title: "Salon, location courte durée", image: `${M}/landing/appart-salon-large.webp`, alt: "Grand salon haussmannien lumineux, canapé blanc et table en verre" },
  { category: "Véhicules", title: "Poste de conduite", image: `${M}/visite/bmw.webp`, alt: "Volant et tableau de bord d'une voiture après nettoyage" },
  { category: "Locaux", title: "Bureau", image: `${M}/visite/bureau-canape.webp`, alt: "Bureau entretenu : parquet propre, canapé gris et armoire" },
  { category: "Véhicules", title: "Banquette, injection-extraction", image: `${M}/visite/voiture.webp`, alt: "Un intervenant nettoie une banquette de voiture à l'injecteur-extracteur" },
  { category: "Aviation", title: "Dérive d'avion, lustrage", image: `${M}/terrain/avion-polissage.webp`, alt: "Un intervenant ganté lustre la dérive d'un avion léger", position: "50% 20%" },
  { category: "Locations", title: "Chambre, location courte durée", image: `${M}/landing/appart-chambre-fenetres.webp`, alt: "Chambre lumineuse prête pour les voyageurs, lit refait" },
  { category: "Locaux", title: "Sanitaires", image: `${M}/visite/sanitaires-blancs.webp`, alt: "Sanitaires blancs, lavabo et sol propres" },
  { category: "Véhicules", title: "Cuir rouge, après nettoyage", image: `${M}/cuir-rouge-apres.webp`, alt: "Siège en cuir rouge après nettoyage", position: "50% 60%" },
  { category: "Locations", title: "Salle à manger", image: `${M}/landing/appart-salle-a-manger.webp`, alt: "Table en verre et fauteuils verts dans une salle à manger lumineuse" },
  { category: "Véhicules", title: "Banquette arrière", image: `${M}/banquette-arriere-apres.webp`, alt: "Banquette arrière après nettoyage" },
  { category: "Locaux", title: "Sol de bureau", image: `${M}/visite/bureau-sol-brillant.webp`, alt: "Sol sombre d'un bureau, propre et brillant" },
  { category: "Locations", title: "Cuisine ouverte", image: `${M}/landing/appart-cuisine.webp`, alt: "Cuisine blanche ouverte sur le séjour" },
  { category: "Véhicules", title: "Habitacle", image: `${M}/interieur-auto-apres.webp`, alt: "Habitacle d'un véhicule après nettoyage" }
];

export const galleryCategories: GalleryCategory[] = ["Locaux", "Locations", "Véhicules", "Aviation"];

export const teamPageContent = {
  founder: {
    name: "Kevinh Makaya Mateve",
    role: "Fondateur",
    photo: "/media/photos/fondateur-proclean-empire.webp",
    text: [
      "Kevinh a fondé l'entreprise, installée à Pontoise. C'est votre interlocuteur, de la première visite au suivi des passages.",
      "PCE Facility Service est le nom commercial de ProClean Empire. Nous entretenons des bureaux, des boutiques, des logements en location courte durée, des véhicules de société et des avions."
    ]
  },
  rules: [
    { title: "En tenue", text: "Vos équipes et vos clients savent qui est là, et pourquoi." },
    { title: "Avec le bon matériel", text: "Injecteur-extracteur, brosses, raclettes et microfibres. Un produit adapté à chaque surface." },
    { title: "Avec une liste de tâches", text: "Elle est fixée avec vous, et suivie à chaque passage." }
  ],
  videoUrl: "https://youtube.com/shorts/a9sfrpw13cE"
};

export const processSteps = [
  { title: "Vous nous contactez", text: "Type de lieu, surface, horaires : deux minutes suffisent." },
  { title: "Nous venons voir", text: "La visite est gratuite. Nous repérons les accès et les zones sensibles." },
  { title: "Vous recevez un prix fixe", text: "Le devis détaille les tâches et la fréquence des passages." },
  { title: "Nous intervenons", text: "Aux horaires convenus. Une zone mal faite ? Nous repassons sans frais." }
];
