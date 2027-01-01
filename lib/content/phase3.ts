export type VideoEntry = {
  id: string;
  title: string;
  youtubeUrl?: string;
  videoSrc?: string;
  poster?: string;
  description: string;
  category:
    | "Présentation"
    | "Démonstrations"
    | "Conseils"
    | "Études de cas"
    | "Coulisses"
    | "Interventions";
};

export type BlogCategory =
  | "Entretien bureaux"
  | "Restaurants"
  | "Hôtels"
  | "Conseils"
  | "Hygiène"
  | "Entreprise"
  | "Google Business"
  | "SEO local"
  | "Ménage Airbnb"
  | "Conciergerie d'entreprise";

export const videosPageContent = {
  youtubeChannelUrl: "https://www.youtube.com/@ProCleanEmpire"
};

export const videosList: VideoEntry[] = [
  {
    id: "intervention-terrain-5",
    title: "En intervention, vidéo 1",
    youtubeUrl: "https://youtube.com/shorts/KBKYsuuAkxo",
    description: "Filmée sur place, pendant le travail.",
    category: "Interventions"
  },
  {
    id: "intervention-terrain-1",
    title: "En intervention, vidéo 2",
    youtubeUrl: "https://www.youtube.com/shorts/ek2_qMkBMYA",
    description: "Filmée sur place, pendant le travail.",
    category: "Interventions"
  },
  {
    id: "intervention-terrain-2",
    title: "En intervention, vidéo 3",
    youtubeUrl: "https://www.youtube.com/shorts/UlTWulbv2Hs",
    description: "Filmée sur place, pendant le travail.",
    category: "Interventions"
  },
  {
    id: "intervention-terrain-3",
    title: "En intervention, vidéo 4",
    youtubeUrl: "https://www.youtube.com/shorts/RvO-vX_zr3k",
    description: "Filmée sur place, pendant le travail.",
    category: "Interventions"
  },
  {
    id: "intervention-terrain-4",
    title: "En intervention, vidéo 5",
    youtubeUrl: "https://youtube.com/shorts/zB8DzPshsR0",
    description: "Filmée sur place, pendant le travail.",
    category: "Interventions"
  },
  {
    id: "presentation-proclean-empire",
    title: "Présentation PCE Facility Service",
    videoSrc: "/media/videos/proclean-presentation.mp4",
    poster: "/media/photos/nettoyage-avion-cessna.webp",
    description:
      "Qui nous sommes et comment nous travaillons.",
    category: "Présentation"
  },
  {
    id: "demonstration-nettoyage-1",
    title: "Intérieur d'un véhicule",
    videoSrc: "/media/videos/proclean-demonstration-1.mp4",
    poster: "/media/photos/interieur-auto-apres.webp",
    description: "Nettoyage complet de l'habitacle.",
    category: "Démonstrations"
  },
  {
    id: "demonstration-nettoyage-2",
    title: "Sièges et garnitures",
    videoSrc: "/media/videos/proclean-demonstration-2.mp4",
    poster: "/media/photos/banquette-arriere-apres.webp",
    description: "Nettoyage des tissus et des cuirs.",
    category: "Démonstrations"
  }
];

export const realisationsVideos: VideoEntry[] = [
  {
    id: "realisation-extrait-video-1",
    title: "Location courte durée",
    youtubeUrl: "https://www.youtube.com/shorts/pNpWpXeaPZo",
    description: "Extrait vidéo d'une intervention PCE Facility Service, en complément des études de cas.",
    category: "Interventions"
  },
  {
    id: "realisation-extrait-video-2",
    title: "Une intervention en cours",
    youtubeUrl: "https://youtube.com/shorts/EK7Mhawwy_0",
    description: "Extrait vidéo d'une intervention PCE Facility Service, en complément des études de cas.",
    category: "Interventions"
  },
  {
    id: "realisation-extrait-video-3",
    title: "Locaux professionnels",
    youtubeUrl: "https://youtube.com/shorts/B5YLOZT_glU",
    description:
      "Découvrez comment PCE Facility Service accompagne les entreprises dans l'entretien de leurs locaux professionnels grâce à des prestations organisées, des méthodes éprouvées et un contrôle qualité permanent.",
    category: "Interventions"
  }
];

export const blogPageContent = {
  title: "Blog PCE Facility Service",
  description:
    "Conseils pratiques, nouveautés et coulisses de PCE Facility Service : ménage Airbnb, entretien des bureaux et des commerces, conciergerie d'entreprise.",
  categories: [
    "Ménage Airbnb",
    "Entretien bureaux",
    "Conciergerie d'entreprise",
    "Conseils",
    "Hygiène",
    "Entreprise"
  ] as BlogCategory[],
  placeholder:
    "Nos premiers articles arrivent bientôt."
};

export type BlogPost = {
  id: string;
  title: string;
  excerpt: string;
  category: BlogCategory;
  date: string;
  href: string;
};

export const blogPosts: BlogPost[] = [
  {
    id: "nettoyage-bureaux-cergy-pontoise-frequence",
    title: "Nettoyage de bureaux à Cergy-Pontoise : quelle fréquence choisir ?",
    category: "Entretien bureaux",
    excerpt:
      "Un passage par semaine ou chaque jour ? Les repères pour choisir le bon rythme d'entretien de vos bureaux et commerces à Cergy, Pontoise et dans le Val-d'Oise.",
    date: "19 octobre 2026",
    href: "/blog/nettoyage-bureaux-cergy-pontoise-frequence"
  },
  {
    id: "menage-airbnb-paris-entre-deux-voyageurs",
    title: "Ménage Airbnb à Paris : préparer son logement entre deux voyageurs",
    category: "Ménage Airbnb",
    excerpt:
      "Check-out, linge, consommables et rotations rapides : les étapes d'un ménage de fin de séjour réussi pour les hôtes et conciergeries de Pontoise, Cergy et du Val-d'Oise.",
    date: "19 octobre 2026",
    href: "/blog/menage-airbnb-paris-entre-deux-voyageurs"
  },
  {
    id: "decoration-noel-bureaux-commerces-val-doise",
    title: "Décorer ses bureaux et sa boutique pour Noël dans le Val-d'Oise",
    category: "Conciergerie d'entreprise",
    excerpt:
      "Vitrine, accueil, open space : comment préparer une décoration de Noël réussie pour vos locaux à Cergy, Pontoise ou Roissy, quand la commander et comment la faire installer sans perturber votre activité.",
    date: "19 octobre 2026",
    href: "/blog/decoration-noel-bureaux-commerces-val-doise"
  }
];

export const socialLinks = [
  {
    label: "YouTube",
    href: "https://www.youtube.com/@ProCleanEmpire",
    description: "Nos interventions en vidéo."
  },
  {
    label: "LinkedIn",
    href: "https://www.linkedin.com/company/proclean-empire",
    description: "L'actualité de l'entreprise."
  },
  {
    label: "Instagram",
    href: "https://www.instagram.com/proclean_empire/",
    description: "Avant, après, et le quotidien des équipes."
  },
  {
    label: "Facebook",
    href: "https://www.facebook.com/people/Proclean-Empire/61575993812750/",
    description: "La vie de l'entreprise dans le Val-d'Oise."
  },
  {
    label: "TikTok",
    href: "https://www.tiktok.com/@procleanempire",
    description: "Des interventions en vidéos courtes."
  }
];

export const faqThemes = [
  "Tarifs",
  "Interventions",
  "Qualité",
  "Contrat",
  "Zone",
  "Technique"
] as const;
