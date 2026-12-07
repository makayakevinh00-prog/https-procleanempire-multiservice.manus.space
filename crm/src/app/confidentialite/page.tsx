import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal";
import { COMPANY } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Confidentialité — ProClean Empire",
  description:
    "Quelles données ProClean Empire recueille (position, caméra et films, photos, notifications, analyse par IA), pourquoi, qui y accède et quels sont vos droits.",
  robots: { index: true, follow: true },
};

/** Ce que les pages publiques recueillent réellement, en langage simple. À faire relire par un avocat avant l'ouverture au grand public. */
export default function Privacy() {
  return (
    <LegalPage
      title="Confidentialité"
      intro={`${COMPANY.name} est responsable des données recueillies sur ce service. Voici ce que nous recueillons et pourquoi.`}
      sections={[
        {
          h: "Quand vous réservez un ménage",
          p: [
            "Nom, e-mail, téléphone (facultatif), adresse du logement, moyen d'accès et précisions que vous indiquez.",
            "Ces informations servent à étudier votre demande, à vous répondre, à réaliser le ménage et à établir la facture. L'adresse et le moyen d'accès sont transmis au nettoyeur chargé de l'intervention.",
          ],
        },
        {
          h: "Quand vous vous inscrivez comme nettoyeur",
          p: [
            "Nom, e-mail, téléphone (facultatif), situation professionnelle, SIRET, adresse, code postal, ville et rayon de déplacement ; puis, dans votre profil, votre IBAN et, si vous le souhaitez, une photo de profil.",
            "Ces informations servent à créer votre compte, à vérifier votre SIRET dans l'annuaire officiel des entreprises, à vous proposer les ménages proches de chez vous et à vous payer par virement.",
            "Votre accès se fait par un lien personnel : il n'y a ni mot de passe obligatoire ni compte sur un réseau social.",
          ],
        },
        {
          h: "Votre position",
          p: [
            "L'application demande l'autorisation de position (« quand l'app est active »). Elle n'est utilisée que lorsque l'application est ouverte à l'écran : rien n'est relevé quand le téléphone est verrouillé ou l'application fermée.",
            "Quand vous vous mettez « En ligne », votre position est envoyée au plus toutes les 30 secondes pour vous proposer les ménages proches. Après « Je pars », elle est envoyée toutes les 15 secondes environ pour calculer votre heure d'arrivée et détecter votre arrivée sur place. Elle s'arrête quand vous vous mettez « Hors ligne » ou que le trajet est terminé.",
            "Pour calculer le temps de trajet, votre position et l'adresse du logement sont transmises à un service de calcul d'itinéraire (TomTom, ou OSRM à défaut). Le client voit seulement votre heure d'arrivée, pas votre position. La direction de ProClean Empire voit votre dernière position sur la carte en direct.",
            "Vous pouvez retirer l'autorisation à tout moment dans les réglages de l'iPhone.",
          ],
        },
        {
          h: "Le film du ménage et l'analyse par intelligence artificielle",
          p: [
            "Pour chaque ménage, le nettoyeur filme le logement à son arrivée et à la fin. L'application utilise pour cela la caméra du téléphone, uniquement quand le nettoyeur appuie sur « Filmer ». Le film n'est pas envoyé : l'application en tire environ une image toutes les 2,5 secondes (14 au plus) et n'envoie que ces images. Aucun son n'est enregistré ni envoyé.",
            "Ces images sont analysées par un service d'intelligence artificielle (Anthropic) pour contrôler le nettoyage et repérer un objet non retrouvé ou abîmé. Le résultat est un signalement à vérifier : il n'est jamais une accusation, et une personne de ProClean Empire le relit.",
            "Les images ne doivent montrer que le logement. Elles sont réservées à ProClean Empire, au propriétaire ou à la conciergerie concernés (des captures peuvent leur être jointes dans un e-mail) et au nettoyeur qui les a tournées.",
          ],
        },
        {
          h: "Photo de profil",
          p: [
            "Si vous choisissez une photo de profil, l'application ouvre le sélecteur de l'iPhone (appareil photo ou photothèque). Seule la photo que vous choisissez est lue, réduite à 320 pixels sur votre téléphone, puis envoyée. Elle est visible de la direction de ProClean Empire.",
          ],
        },
        {
          h: "Notifications",
          p: [
            "Si vous les acceptez, l'application reçoit des notifications (nouvelle demande de ménage, rappels). Pour cela, le jeton de votre téléphone, fourni par Apple, est enregistré avec votre compte et utilisé pour vous envoyer ces notifications par le service d'Apple. Il est supprimé si Apple indique que l'application n'est plus installée. Sans notification, vous êtes prévenu par e-mail.",
          ],
        },
        {
          h: "Vérification d'identité",
          p: [
            "Si elle vous est demandée, la vérification (pièce d'identité et selfie) est faite par notre prestataire Stripe. ProClean Empire ne conserve ni la pièce ni la photo, seulement le résultat de la vérification.",
          ],
        },
        {
          h: "Messages et signalements",
          p: [
            "Les messages que vous échangez à propos d'un ménage et les problèmes que vous signalez sont conservés avec ce ménage. Ils sont lus par la direction et, selon le cas, par le propriétaire ou la conciergerie.",
          ],
        },
        {
          h: "Qui y accède",
          p: [
            "La direction de ProClean Empire et, pour ce qui est nécessaire à une intervention, le nettoyeur concerné, le propriétaire ou la conciergerie.",
            "Nos prestataires techniques n'y accèdent que pour faire fonctionner le service : hébergement du site (Vercel), base de données (Supabase), envoi des e-mails (Resend), analyse des images (Anthropic), vérification d'identité et paiements (Stripe), calcul d'itinéraire (TomTom, OSRM) et notifications de l'iPhone (Apple).",
            "Aucune donnée n'est vendue ni utilisée à des fins publicitaires, et l'application ne suit pas ses utilisateurs d'un service ou d'un site à l'autre.",
          ],
        },
        {
          h: "Durée de conservation",
          p: [
            "Vos données sont conservées le temps nécessaire au traitement de votre demande ou à la vie de votre compte, puis pendant la durée imposée par nos obligations légales, notamment comptables.",
            "Nettoyeur : vous pouvez supprimer votre compte dans l'application (Profil › Supprimer mon compte). Votre compte et vos données personnelles sont alors supprimés sous 30 jours ; les factures et virements déjà faits sont conservés aussi longtemps que la loi l'impose.",
          ],
        },
        {
          h: "Vos droits",
          p: [
            <>
              Vous pouvez demander l&apos;accès à vos données, leur
              rectification ou leur effacement en écrivant à{" "}
              <a
                className="font-bold text-[var(--a-pri)]"
                href={`mailto:${COMPANY.email}`}
              >
                {COMPANY.email}
              </a>
              .
            </>,
            "Si vous estimez que vos droits ne sont pas respectés, vous pouvez adresser une réclamation à la CNIL (cnil.fr).",
          ],
        },
        {
          h: "Cookies",
          p: [
            "Ce service n'utilise que les cookies nécessaires à son fonctionnement (connexion, préférences d'affichage). Aucun cookie publicitaire n'est déposé.",
          ],
        },
      ]}
    />
  );
}
