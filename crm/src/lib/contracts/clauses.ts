/**
 * Bibliothèque de clauses des contrats ProClean Empire, par catégorie de client.
 *  - airbnb  : repris du contrat de prestation « logement meublé en courte durée » signé par ProClean Empire.
 *  - airbnb : gestion d'un logement en location courte durée, rémunérée au pourcentage des revenus (sans le ménage).
 *  - airbnb_menage : ménage entre deux séjours, au prix par passage (contrat séparé de la gestion).
 *  - logement : même contrat complet, pour l'entretien régulier d'un logement loué ou d'une colocation (client professionnel : bailleur, gestionnaire).
 *  - bureaux / commerce : contrat complet en 17 articles, repris du contrat d'entretien signé par ProClean Empire (TVA 20 %, essai 3 mois, non-débauchage 3 mois).
 * Les passages entre crochets [ … ] sont à compléter : ils s'affichent en bleu dans le PDF.
 * Ces textes doivent être relus par un conseil juridique avant tout usage contractuel.
 */
export type ContractCategory = "airbnb" | "airbnb_menage" | "logement" | "bureaux" | "commerce";
export const CATEGORY_LABEL: Record<ContractCategory, string> = { airbnb: "Airbnb — gestion au pourcentage", airbnb_menage: "Airbnb — ménage entre séjours", logement: "Logement / colocation", bureaux: "Bureaux", commerce: "Commerce" };

export const LEGAL_REP = { name: "Kevinh MAKAYA-MATEVE", title: "Président" };

export interface Block { h?: string; p?: string; bullets?: string[] }
export interface Article { title: string; blocks: Block[] }
export interface ContractInput {
  category: ContractCategory;
  contract: { label: string; billing_mode: string; monthly_amount_ht: number | null; per_visit_amount_ht: number | null; terms: string | null; start_date: string | null; end_date: string | null;
    visits_per_week: number | null; weekdays: (number | string)[] | null; start_time: string | null; hours_per_visit: number | null; notes: string | null };
  client: { name: string; kind: string | null; address: string | null; postal_code: string | null; city: string | null; phone: string | null; email: string | null; siret: string | null };
  site: { name: string | null; address: string | null } | null;
  ref: string;
}
export interface BuiltContract {
  title: string; subtitle: string; ref: string;
  summary: [string, string][];
  parties: { provider: string[]; client: string[]; place: string };
  articles: Article[];
  /** Rôles inversés (sous-traitance) : ProClean Empire est le Donneur d'ordre, la contrepartie est le Prestataire. */
  reverse?: boolean;
}

const ph = (x: string) => `[ ${x} ]`;
const eur = (n: number) => `${n.toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d),)/g, " ")} €`;
const ttc = (ht: number) => Math.round(ht * 1.2 * 100) / 100;
const DAYS: Record<string, string> = { lun: "lundi", mar: "mardi", mer: "mercredi", jeu: "jeudi", ven: "vendredi", sam: "samedi", dim: "dimanche", lundi: "lundi", mardi: "mardi", mercredi: "mercredi", jeudi: "jeudi", vendredi: "vendredi", samedi: "samedi", dimanche: "dimanche" };

function months(a: string | null, b: string | null, fallback: number) {
  if (!a || !b) return fallback;
  const m = Math.round((new Date(b).getTime() - new Date(a).getTime()) / (30.44 * 86_400_000));
  return m > 0 ? m : fallback;
}
const dateFr = (d: string | null) => (d ? new Date(`${d.slice(0, 10)}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }).replace(/^1 /, "1er ") : ph("date de début"));

function common(i: ContractInput) {
  const c = i.client;
  const addr = [c.address, [c.postal_code, c.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const place = i.site?.address ?? addr ?? "";
  return { addr, place: place || ph("adresse du site") };
}

function rhythm(i: ContractInput) {
  const c = i.contract;
  const ISO = ["", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
  const days = (c.weekdays ?? []).map((d) => (typeof d === "number" ? ISO[d] ?? String(d) : DAYS[String(d).toLowerCase()] ?? String(d)));
  const freq = c.visits_per_week ? (c.visits_per_week >= 1 ? `${String(c.visits_per_week).replace(".", ",")} passage(s) par semaine` : `${Math.round(1 / c.visits_per_week)} semaine(s) sur 1`) : ph("fréquence des passages");
  const when = days.length ? `les ${days.join(", ")}` : ph("jours d'intervention");
  const hour = c.start_time ? `à partir de ${c.start_time.slice(0, 5).replace(":", " h ")}`.replace(" h 00", " h") : ph("horaires d'intervention");
  return { freq, when, hour };
}

const COMMON_ART_END = (resp: Block[], conf: Block[]): Article[] => [
  { title: "Responsabilité et assurance", blocks: resp },
  { title: "Confidentialité et données personnelles", blocks: conf },
  { title: "Droit applicable et litiges", blocks: [{ p: `Le contrat est soumis au droit français. Les Parties recherchent d'abord une solution amiable. À défaut d'accord, le litige est porté devant le tribunal compétent. Si le Client agit en tant que consommateur, il peut recourir gratuitement au médiateur de la consommation ${ph("nom et site du médiateur")}.` }] }
];

const RESP_STD: Block[] = [
  { p: `Le Prestataire est assuré en responsabilité civile professionnelle auprès de Hiscox (contrat n° RCP260713235108, par l'intermédiaire d'Assurup), à hauteur de 50 000 € par période d'assurance. Il maintient cette assurance pendant toute la durée du contrat et remet son attestation au Client sur simple demande. Il répond des dommages causés par son personnel pendant ses interventions.` },
  { p: "Réclamations : le Client signale par écrit toute prestation insuffisante dans les 48 heures. Si la réclamation est fondée, le Prestataire intervient à nouveau sans frais." },
  { p: "Force majeure : aucune Partie n'est responsable d'une inexécution causée par un cas de force majeure au sens de l'article 1218 du Code civil." }
];
const CONF_STD: Block[] = [{ p: "Le Prestataire garde confidentiels les codes, clés, badges et informations relatives aux locaux et au Client, pendant le contrat et 2 ans après. Les données personnelles sont traitées uniquement pour exécuter le contrat, conformément au RGPD. Les photos prises sur place servent au suivi des prestations et ne sont pas utilisées à des fins commerciales sans accord." }];

export function buildContract(i: ContractInput): BuiltContract {
  const { addr, place } = common(i);
  const { freq, when, hour } = rhythm(i);
  const c = i.contract;
  const client = i.client;
  const clientLines = [client.name, client.siret ? `SIRET ${client.siret}` : "", addr, [client.phone, client.email].filter(Boolean).join(" · ")].filter(Boolean);
  const provider = ["ProClean Empire", "représentée par " + LEGAL_REP.name + ", " + LEGAL_REP.title];
  const rep = clientLines.length ? clientLines : [ph("identité du client")];

  if (i.category === "airbnb") {
    const pct = /(\d+(?:[.,]\d+)?)\s*%/.exec(c.terms ?? "")?.[1]?.replace(",", ".");
    const dur = months(c.start_date, c.end_date, 3);
    const articles: Article[] = [
      { title: "Objet du contrat", blocks: [
        { p: "Le Client confie au Prestataire, qui l'accepte, l'entretien de son Logement et les services associés pendant les séjours des voyageurs et en son absence : suivi du calendrier des réservations, accueil et départ des voyageurs, remise des clés en main propre, gestion des réparations et intervention en cas de sinistre ou d'urgence. Le ménage entre deux séjours, le linge et les consommables ne font pas partie du présent contrat : ils font l'objet d'un contrat de ménage distinct." },
        { p: "Le Client reste seul hôte titulaire de l'annonce et seul à encaisser les loyers des voyageurs. Il ajoute le Prestataire comme co-hôte sur les plateformes, avec accès au calendrier des réservations et à la messagerie des voyageurs, sans accès aux versements. Le Prestataire n'encaisse aucun loyer, ne conclut aucune location au nom du Client et n'intervient pas comme agent immobilier. Il s'agit d'un contrat de prestation de services indépendant, sans lien de subordination." }
      ] },
      { title: "Description des prestations", blocks: [
        { h: "Accueil et départ des voyageurs", bullets: ["Accueil des voyageurs à leur arrivée (check-in) et remise des clés en main propre, à l'heure convenue avec eux.", "Présentation du Logement, de ses équipements et des règles de la maison.", "État des lieux de sortie et récupération des clés au départ (check-out).", `Réponse aux demandes pratiques des voyageurs pendant le séjour, de ${ph("9 h")} à ${ph("21 h")}.`] },
        { h: "Suivi du Logement et gestion des réparations", p: "Après chaque séjour, le Prestataire transmet au Client un compte-rendu avec photos et lui signale toute anomalie : casse, panne, dégradation, objet oublié. Le Prestataire gère les réparations nécessaires : il sollicite les devis auprès d'artisans qualifiés, les transmet au Client pour validation, puis organise et contrôle l'intervention. Aucun travail n'est commandé sans l'accord écrit du Client (e-mail ou message suffisant). Le coût des réparations, des travaux et des achats de mobilier ou d'équipement reste à la charge du Client, qui règle directement les artisans." },
        { h: "Sinistres et urgences", p: `En cas de sinistre ou d'urgence (dégât des eaux, panne de chauffage, serrure bloquée, bris de vitre, problème électrique…), le Prestataire intervient dans les meilleurs délais, prévient immédiatement le Client et prend les mesures conservatoires nécessaires. Si le Client ne peut être joint et que la situation l'exige, le Prestataire est autorisé à engager une intervention d'urgence dans la limite de ${ph("300")} € TTC, à la charge du Client, sur justificatif. Au-delà, l'accord du Client reste nécessaire.` }
      ] },
      { title: "Rémunération du Prestataire", blocks: [
        ...(!pct ? [{ h: "Rémunération de gestion", p: `En contrepartie des prestations ci-dessus, le Prestataire perçoit ${ph("taux")} % TTC des revenus locatifs du Logement, TVA au taux de 20 % incluse. Les revenus locatifs sont les sommes versées au Client par les plateformes pour les séjours terminés dans le mois, hors frais de ménage payés par les voyageurs, hors commissions des plateformes et hors taxe de séjour.` }] : []),
        ...(pct ? [{ h: `Rémunération de gestion : ${pct.replace(".", ",")} % des revenus locatifs`, p: `En contrepartie des prestations ci-dessus, le Prestataire perçoit ${pct.replace(".", ",")} % TTC des revenus locatifs du Logement, TVA au taux de 20 % incluse. Les revenus locatifs sont les sommes versées au Client par les plateformes pour les séjours terminés dans le mois, hors frais de ménage payés par les voyageurs, hors commissions des plateformes et hors taxe de séjour.` }] : []),
        { h: "Ce que couvre la rémunération", p: "La rémunération couvre les frais du Prestataire pour exécuter le présent contrat : personnel, déplacements et coordination des artisans. Ne sont pas compris : le ménage entre séjours, le linge et les consommables (contrat de ménage distinct), le coût des artisans et des réparations, et l'achat d'équipements." },
        { h: "Facturation et paiement", p: `Le Client transmet au Prestataire, au plus tard le ${ph("5")} de chaque mois, le relevé des versements des plateformes du mois précédent, ou lui donne un accès en lecture. Le Prestataire émet alors sa facture mensuelle. La facture est payable par virement sous ${ph("15")} jours. Tout retard entraîne des pénalités égales à trois fois le taux d'intérêt légal. Une relance est adressée dès le lendemain de l'échéance ; si la facture reste impayée à la 3e relance, une indemnité forfaitaire de 40 € pour frais de recouvrement est ajoutée (art. L441-10 et D441-5 du Code de commerce). Après une mise en demeure restée sans effet pendant ${ph("15")} jours, le Prestataire peut suspendre ses prestations jusqu'au paiement.` },
        { h: "Révision de la rémunération", p: "Chaque année, les Parties font le bilan du contrat (volume de réservations, revenus locatifs, interventions réalisées) et peuvent réviser le taux de rémunération par un avenant signé des deux Parties. À défaut d'accord, les conditions en vigueur continuent de s'appliquer." }
      ] },
      { title: "Durée, exclusivité et résiliation", blocks: [
        { h: "Durée", p: `Le contrat prend effet le ${dateFr(c.start_date)} pour une durée de ${dur} mois. Il se renouvelle ensuite par tacite reconduction par périodes de ${dur} mois. Les ${dur} premiers mois constituent une période d'essai : chaque Partie peut y mettre fin sans indemnité, avec un préavis de 15 jours, par lettre recommandée ou e-mail avec accusé de réception.` },
        { h: "Exclusivité", p: "Pendant la durée du contrat, le Client confie au seul Prestataire l'accueil des voyageurs et la remise des clés du Logement." },
        { h: "Résiliation", p: `Après la période d'essai, chaque Partie peut résilier le contrat avec un préavis de ${ph("2")} mois, par lettre recommandée ou e-mail avec accusé de réception. Les séjours déjà réservés pendant le préavis restent gérés par le Prestataire et donnent lieu à rémunération. En cas de manquement grave (impayé, accès refusé, prestations non réalisées, violation de la confidentialité), l'autre Partie peut résilier de plein droit 15 jours après une mise en demeure restée sans effet. En fin de contrat, le Prestataire restitue toutes les clés, badges et moyens d'accès, contre décharge.` }
      ] },
      { title: "Obligations des Parties", blocks: [
        { p: "Le Prestataire s'engage à : exécuter les prestations avec soin et selon les règles de l'art ; être présent ou représenté aux heures d'arrivée et de départ convenues ; assurer la continuité du service en cas d'absence d'un intervenant ; intervenir dans les meilleurs délais en cas de sinistre ou d'urgence. Il est tenu à une obligation de moyens." },
        { p: `Le Client s'engage à : transmettre chaque réservation dès sa confirmation ; remettre au Prestataire ${ph("4")} jeux de clés, ainsi que les codes d'accès ; rester joignable en cas d'urgence et répondre rapidement aux devis transmis ; maintenir le Logement équipé, conforme et assuré ; respecter la réglementation de la location meublée de tourisme (déclaration en mairie, plafond de nuitées, règlement de copropriété).` }
      ] },
      ...COMMON_ART_END([
        RESP_STD[0],
        { p: "Le Prestataire n'est pas responsable des dégradations, vols, nuisances ou annulations causés par les voyageurs. Il les signale au Client avec photos dans les 24 heures, pour que celui-ci puisse les réclamer via la plateforme. Les artisans intervenant sur devis accepté par le Client agissent sous leur propre responsabilité et leur propre garantie. Le Client souscrit une assurance propriétaire non occupant couvrant la location de courte durée." },
        RESP_STD[1], RESP_STD[2]
      ], CONF_STD)
    ];
    return {
      title: "Contrat de prestation de services de conciergerie", subtitle: "Gestion d'un logement meublé en location de courte durée", ref: i.ref,
      summary: [["Référence", i.ref], ["Durée", `${dur} mois`], ["Rémunération", pct ? `${pct.replace(".", ",")} % TTC des revenus locatifs` : ph("taux à compléter")]],
      parties: { provider, client: rep, place: `Le Logement : ${place}.` }, articles
    };
  }

  // Bureaux & commerce : entretien régulier de locaux — contrat complet (17 articles), repris du contrat signé par ProClean Empire.
  const isShop = i.category === "commerce";
  const isHome = i.category === "logement";
  const isStay = i.category === "airbnb_menage";
  const ht = c.monthly_amount_ht ? Number(c.monthly_amount_ht) : null;
  const perVisit = c.per_visit_amount_ht ? Number(c.per_visit_amount_ht) : null;
  const dur = months(c.start_date, c.end_date, 12);
  // Ménage entre séjours : le forfait peut être écrit dans les conditions (« 9 % des revenus + 155 € TTC par séjour »).
  const stayTtc = Number(/(\d+(?:[.,]\d+)?)\s*€/.exec((c.terms ?? "").replace(/^[^+]*%/, ""))?.[1]?.replace(",", ".") ?? 0) || null;
  const priceLine = c.billing_mode === "passage" && perVisit
    ? `${eur(perVisit)} HT par passage, soit ${eur(ttc(perVisit))} TTC (TVA 20 %)`
    : isStay && stayTtc ? `${eur(Math.round((stayTtc / 1.2) * 100) / 100)} HT par séjour, soit ${eur(stayTtc)} TTC (TVA 20 %)`
    : isStay ? ph("prix par séjour")
    : ht ? `${eur(ht)} HT par mois, soit ${eur(ttc(ht))} TTC (TVA 20 %)` : (c.terms ?? ph("prix convenu"));
  const lrar = "par lettre recommandée avec avis de réception ou par e-mail avec accusé de réception";
  const articles: Article[] = [
    { title: "Objet du contrat et documents contractuels", blocks: [
      { p: `Le Client confie au Prestataire, qui l'accepte, l'entretien et le nettoyage ${isStay ? "du logement meublé qu'il loue en courte durée ou dont il assure la gestion, entre deux séjours de voyageurs, situé" : isHome ? "du logement qu'il gère ou donne en location (logement loué ou colocation), situé" : isShop ? "de son commerce situé" : "de ses locaux professionnels situés"} ${place}, dans les conditions du présent contrat.` },
      { p: "Il s'agit d'un contrat de prestation de services indépendant. Les Parties agissent en professionnels indépendants : le contrat ne crée entre elles ni lien de subordination, ni société, ni mandat, ni relation de travail." },
      ...(isStay ? [{ p: "Le Prestataire n'encaisse aucun loyer et n'intervient pas dans la location. La gestion du logement (accueil des voyageurs, remise des clés, suivi des réservations), si elle lui est confiée, fait l'objet d'un contrat distinct." }] : []),
      { p: "Le contrat est formé du présent document, du devis accepté par le Client, du cahier des charges lorsqu'il existe, et des avenants signés. En cas de contradiction, le présent contrat prévaut sur le devis, et les avenants prévalent sur le contrat pour ce qu'ils modifient." }
    ] },
    { title: "Description des prestations", blocks: [
      { h: "Prestations d'entretien", bullets: isStay
        ? ["Ménage complet du logement après chaque départ de voyageurs : toutes les pièces, cuisine, sanitaires, sols et surfaces.", "Vidage des poubelles, remise en ordre du logement et vérification qu'aucun objet n'a été oublié.", "Changement du linge de lit et de toilette et refaite des lits, lorsque le devis le prévoit.", "Réassort des consommables fournis par le Client (papier toilette, savon, sacs poubelle).", "Compte-rendu avec photos après chaque passage, et signalement de toute casse, panne ou dégradation constatée."]
        : isHome
        ? ["Nettoyage des parties communes du logement : entrée, couloirs, séjour, escaliers.", "Nettoyage de la cuisine : plans de travail, évier, plaques, extérieur des appareils, table et chaises.", "Nettoyage et désinfection des salles de bain et des WC.", "Aspiration et lavage des sols, dépoussiérage des surfaces et du mobilier commun.", "Vidage des poubelles communes et remplacement des sacs.", "Les chambres et espaces privatifs des occupants ne sont nettoyés que si le devis le prévoit."]
        : isShop
        ? ["Nettoyage des sols de la surface de vente, de la réserve et des zones de passage (aspiration et lavage).", "Dépoussiérage des rayonnages, présentoirs, comptoirs, caisses et mobilier.", "Nettoyage des espaces d'accueil et des cabines, vidage des poubelles et remplacement des sacs.", "Nettoyage et désinfection des sanitaires et de l'espace du personnel.", "Nettoyage de la vitrine et des vitres accessibles, selon la fréquence convenue au devis."]
        : ["Nettoyage des sols (aspiration et lavage) des bureaux, salles de réunion et zones de circulation.", "Dépoussiérage des postes de travail, du mobilier et des équipements.", "Désinfection des surfaces de contact : poignées, interrupteurs, plans de travail.", "Vidage des corbeilles et remplacement des sacs poubelles.", "Nettoyage et désinfection des sanitaires et des espaces de pause.", "Réapprovisionnement des consommables sanitaires mis à disposition par le Client."] },
      { p: "Le détail des prestations, des locaux concernés et des tâches par zone figure au devis accepté et, s'il existe, au cahier des charges annexé." },
      { h: "Fréquence et horaires", p: isStay ? "Le ménage a lieu après chaque départ de voyageurs et avant l'arrivée des suivants, d'après le calendrier des réservations. Le Client transmet chaque réservation dès sa confirmation, ou donne au Prestataire un accès en lecture au calendrier. Une réservation annoncée moins de vingt-quatre (24) heures avant le départ est assurée selon les disponibilités du Prestataire, et peut être majorée au tarif convenu." : `Les interventions ont lieu ${freq}, ${when}, ${hour}${isHome ? ". Le Client prévient les occupants des jours et heures de passage" : isShop ? ", avant l'ouverture ou après la fermeture du commerce, de façon à ne pas gêner la clientèle" : ", en dehors de la présence du personnel lorsque c'est possible"}. Les jours et horaires sont fixés d'un commun accord et peuvent être ajustés par simple accord écrit (e-mail compris), sans avenant, tant que le volume des prestations et le prix ne changent pas.` },
      { h: "Produits et matériel", p: "Sauf mention contraire au devis, le Prestataire fournit les produits, le matériel et les équipements professionnels nécessaires, conformes à la réglementation. Le Client met à disposition l'eau, l'électricité et, si possible, un local de rangement. Les consommables sanitaires (papier, savon, essuie-mains, sacs) sont fournis par le Client, sauf mention contraire au devis." },
      { h: "Prestations supplémentaires", p: "Toute prestation non prévue au contrat (remise en état, nettoyage après travaux ou après sinistre, décapage ou cristallisation des sols, shampoing de moquette, nettoyage à haute pression, surface supplémentaire, intervention d'urgence) fait l'objet d'un devis complémentaire accepté par le Client avant exécution. Aucune prestation supplémentaire n'est facturée sans cet accord, sauf urgence mettant en danger la sécurité des personnes ou des biens." }
    ] },
    { title: "Durée", blocks: [
      { h: "Durée ferme", p: `Le contrat prend effet le ${dateFr(c.start_date)} pour une durée ferme de ${dur} mois.` },
      { h: "Période d'essai", p: `Les trois (3) premiers mois constituent une période d'essai, qui permet aux Parties d'évaluer la qualité des prestations et leur collaboration. Pendant cette période, chaque Partie peut mettre fin au contrat, sans indemnité, avec un préavis de quinze (15) jours calendaires, notifié ${lrar}.` },
      { h: "Renouvellement", p: `À son échéance, le contrat se renouvelle par tacite reconduction par périodes successives de vingt-quatre (24) mois, sauf dénonciation par l'une des Parties, notifiée ${lrar}, au moins trois (3) mois avant l'échéance.` }
    ] },
    { title: "Prix et TVA", blocks: [
      { h: "Prix", p: `Le prix convenu est de ${priceLine}. Les prix sont exprimés hors taxes ; la TVA au taux en vigueur (20 % à la date de signature) s'y ajoute. Le prix comprend les prestations prévues au contrat et au devis, les produits, le matériel et les déplacements habituels.` },
      { h: "Révision", p: "Le prix peut être révisé une fois par an, à la date anniversaire du contrat, pour tenir compte de l'évolution des coûts du secteur de la propreté (salaires, charges, produits). La révision est notifiée par écrit au moins trente (30) jours avant sa prise d'effet. Si la hausse dépasse 5 % sur un an, le Client peut la refuser et mettre fin au contrat sans indemnité à la date de prise d'effet, en le notifiant par écrit avant cette date." },
      { h: "Interventions exceptionnelles", p: "Les interventions demandées en urgence, en dehors des horaires convenus, un dimanche ou un jour férié sont facturées en plus, au tarif communiqué au Client et accepté par lui avant l'intervention." }
    ] },
    { title: "Facturation et paiement", blocks: [
      { h: "Facturation", p: isStay ? "Le Prestataire émet une facture mensuelle, à terme échu, qui détaille les séjours du mois, transmise par e-mail." : "Le Prestataire émet une facture mensuelle, à terme échu, transmise par e-mail." },
      { h: "Paiement", p: `La facture est payable sous ${ph("15")} jours à compter de sa date d'émission, par prélèvement SEPA (le Client signe un mandat avant la première prestation) ou par virement bancaire. Le paiement est réputé effectué à l'encaissement des fonds. Aucun escompte n'est accordé pour paiement anticipé.` },
      { h: "Retard de paiement", p: "Tout retard entraîne de plein droit des pénalités égales à trois fois le taux d'intérêt légal. Une relance est adressée dès le lendemain de l'échéance ; si la facture reste impayée à la 3e relance, une indemnité forfaitaire de 40 € pour frais de recouvrement est ajoutée (art. L441-10 et D441-5 du Code de commerce). Tout prélèvement rejeté du fait du Client donne lieu à la refacturation des frais bancaires supportés par le Prestataire." },
      { h: "Suspension", p: `Après une mise en demeure restée sans effet pendant ${ph("15")} jours, le Prestataire peut suspendre ses prestations jusqu'au paiement complet. Cette suspension n'est pas une inexécution du Prestataire, et le forfait reste dû pour la période de suspension.` },
      { h: "Contestation", p: "Le Client qui conteste une facture le signale par écrit dans les huit (8) jours de sa réception, en précisant le motif. Il ne peut pas retenir ni compenser le paiement des sommes non contestées." }
    ] },
    { title: "Exécution des prestations", blocks: [
      { p: "Le Prestataire exécute les prestations avec soin, diligence et professionnalisme, selon les règles de l'art, avec un personnel formé. Il est tenu à une obligation de moyens." },
      { h: "Continuité du service", p: "En cas d'absence de l'intervenant habituel (maladie, congés, indisponibilité), le Prestataire le remplace par un intervenant qualifié afin que les passages prévus soient assurés. Si un passage ne peut pas être assuré du fait du Prestataire, il est reporté dans les meilleurs délais ou, à défaut, déduit de la facture." },
      { h: "Report d'une intervention", p: "En cas de fermeture exceptionnelle du site ou d'empêchement, la Partie concernée prévient l'autre au moins quarante-huit (48) heures à l'avance, et les Parties conviennent d'une nouvelle date. Une intervention annulée par le Client moins de vingt-quatre (24) heures avant, ou rendue impossible de son fait, est facturée." },
      { h: "Suivi", p: "Sur demande du Client, le Prestataire transmet un compte-rendu d'intervention, accompagné de photos avant et après." },
      { h: "Règles du site", p: "Le Prestataire respecte les consignes de sécurité, le règlement intérieur et les procédures du site qui lui ont été communiqués avant son intervention." }
    ] },
    { title: "Accès aux locaux et clés", blocks: [
      { h: "Accès", p: `Le Client garantit au Prestataire un accès libre et sûr aux locaux aux jours et horaires convenus. Il lui remet les clés, badges et codes nécessaires${isShop ? ", y compris le code d'alarme" : ""}, contre un reçu daté.` },
      { h: "Garde des clés", p: "Le Prestataire conserve les clés, badges et codes en lieu sûr, ne les reproduit pas et ne les confie qu'aux intervenants affectés au site. En cas de perte ou de vol de son fait, il prévient immédiatement le Client et prend à sa charge le remplacement des clés ou badges concernés." },
      { h: "Accès impossible", p: "Si l'intervention ne peut pas avoir lieu du fait du Client (local fermé, badge ou code inopérant, accès refusé, fermeture non signalée), elle est réputée réalisée et reste facturée." },
      { h: "Sécurité", p: "Le Client informe le Prestataire de tout risque particulier lié aux locaux, aux équipements ou à son activité. Le Prestataire peut refuser d'intervenir si les conditions de sécurité ne permettent pas de travailler sans risque pour les personnes ou les biens." },
      { h: "Restitution", p: "À la fin du contrat, le Prestataire restitue toutes les clés, badges et moyens d'accès, contre décharge." }
    ] },
    { title: "Garantie qualité", blocks: [
      { h: "Réclamation", p: "Le Client signale par écrit (e-mail suffisant), dans les quarante-huit (48) heures qui suivent l'intervention, toute prestation qu'il estime insuffisante, en précisant la zone et le défaut constaté." },
      { h: "Reprise gratuite", p: "Si la réclamation est fondée, le Prestataire revient corriger la prestation sans frais, dans les quarante-huit (48) heures ouvrées. Si un même défaut est constaté et non corrigé à trois reprises sur une période de deux mois, le Client peut résilier le contrat sans indemnité, après mise en demeure restée sans effet pendant quinze (15) jours." },
      { h: "Acceptation", p: "Sans réclamation dans ce délai, la prestation est réputée conforme et acceptée." },
      { h: "Limites", p: "La garantie ne couvre pas les insuffisances dues à une utilisation anormale des locaux après le passage, à l'absence d'entretien entre deux passages, à une dégradation causée par le Client ou un tiers, ou à un cas de force majeure." }
    ] },
    { title: "Résiliation", blocks: [
      { h: "Pendant la période d'essai", p: "Chaque Partie peut résilier le contrat pendant les trois premiers mois, dans les conditions de l'article 3." },
      { h: "Après la période d'essai", p: "Le contrat est ferme jusqu'à son terme. Aucune Partie ne peut y mettre fin avant, sauf accord écrit des deux Parties ou cas prévus au présent article." },
      { h: "Résiliation pour manquement grave", p: `En cas de manquement grave de l'une des Parties, l'autre peut résilier le contrat de plein droit quinze (15) jours après une mise en demeure, notifiée ${lrar}, restée sans effet. Sont notamment des manquements graves : le non-paiement répété des factures, le refus injustifié d'accès aux locaux, la non-réalisation répétée des prestations, la violation de la confidentialité.` },
      { h: "Autres cas", p: "Le contrat peut aussi être résilié de plein droit en cas de cessation définitive d'activité de l'une des Parties, ou de force majeure dans les conditions de l'article 10." },
      { h: "Résiliation anticipée sans motif", p: "La Partie qui met fin au contrat avant son terme en dehors des cas ci-dessus doit à l'autre une indemnité forfaitaire égale au prix des prestations restant à courir jusqu'au terme, dans la limite de trois (3) mois de forfait." },
      { h: "Effets", p: "La résiliation ne dispense pas le Client de payer les prestations déjà réalisées. Le Prestataire restitue les clés, badges et matériels du Client ; le Client restitue le matériel du Prestataire resté sur le site." }
    ] },
    { title: "Force majeure et imprévision", blocks: [
      { p: "Aucune Partie n'est responsable d'un retard ou d'une inexécution causé par un cas de force majeure au sens de l'article 1218 du Code civil (catastrophe naturelle, incendie, inondation, épidémie, décision administrative, grève générale ou des transports, coupure généralisée d'électricité, accès aux locaux impossible pour une cause extérieure aux Parties). La Partie concernée prévient l'autre sans délai ; les obligations sont suspendues pendant l'événement et les prestations non réalisées ne sont pas facturées." },
      { p: "Si l'événement dure plus de soixante (60) jours consécutifs, chaque Partie peut résilier le contrat sans indemnité, par notification écrite. En cas de changement de circonstances imprévisible rendant l'exécution excessivement onéreuse pour une Partie, les Parties renégocient de bonne foi les conditions du contrat (article 1195 du Code civil)." }
    ] },
    { title: "Assurance et responsabilité", blocks: [
      RESP_STD[0],
      { h: "Responsabilité du Prestataire", p: "Le Prestataire répond des dommages matériels directs causés au Client par sa faute ou celle de ses intervenants pendant les prestations. Le Client signale tout dommage par écrit, avec photos, dans les soixante-douze (72) heures de sa découverte, pour permettre la déclaration à l'assureur." },
      { h: "Limites", p: "Le Prestataire ne répond pas des dommages indirects (perte d'exploitation, de chiffre d'affaires, de clientèle ou de données). Sa responsabilité est limitée, par sinistre, au plafond de garantie de son assurance, sauf faute lourde, faute intentionnelle ou dommage corporel. Il n'est pas responsable de l'usure normale, d'un vice propre des matériaux ou équipements, ni des objets de valeur, espèces ou documents confidentiels laissés sans protection dans les locaux." },
      { h: "Assurance du Client", p: "Le Client déclare que ses locaux et leur contenu sont assurés (incendie, dégât des eaux, vol)." }
    ] },
    { title: "Personnel, sous-traitance et obligations sociales", blocks: [
      { p: "Les intervenants restent sous la seule autorité du Prestataire, qui respecte le droit du travail et les règles de santé et de sécurité. Le Prestataire peut faire intervenir un salarié, un collaborateur ou un sous-traitant qualifié de son choix ; il reste seul responsable de la bonne exécution des prestations envers le Client." },
      { h: "Attestation de vigilance", p: "Le Prestataire certifie être à jour de ses déclarations et paiements sociaux et fiscaux et ne pas recourir au travail dissimulé. Il remet au Client, à la signature puis tous les six mois sur demande, son attestation de vigilance URSSAF et un extrait d'immatriculation (articles L8222-1 et D8222-5 du Code du travail)." }
    ] },
    { title: "Confidentialité, photographies et données personnelles", blocks: [
      { h: "Confidentialité", p: "Chaque Partie garde strictement confidentiels les informations, documents, codes d'accès et données de l'autre Partie dont elle a connaissance, pendant le contrat et cinq (5) ans après sa fin." },
      { h: "Photographies", p: "Le Prestataire peut prendre des photos avant et après ses interventions, pour le suivi et le contrôle de la qualité. Il ne publie aucune photo permettant d'identifier le Client, ses salariés, ses clients, les occupants ou ses locaux (enseigne, logo, intérieur reconnaissable, documents) sans son accord écrit préalable." },
      { h: "Données personnelles", p: "Chaque Partie traite les données personnelles nécessaires à l'exécution du contrat (coordonnées des interlocuteurs, facturation) conformément au RGPD, ne les utilise pas à d'autres fins et ne les revend pas. Toute personne concernée peut exercer ses droits en écrivant à contact@procleanempire.com." }
    ] },
    { title: "Non-débauchage", blocks: [
      { p: "Pendant le contrat et douze (12) mois après sa fin, le Client s'interdit d'embaucher ou de faire travailler, directement ou par un intermédiaire, un salarié, collaborateur ou sous-traitant du Prestataire intervenu chez lui, sauf accord écrit du Prestataire. En cas de non-respect, le Client doit au Prestataire une indemnité forfaitaire égale à trois (3) mois de la rémunération brute de la personne concernée, sans préjudice de la réparation du préjudice réellement subi." }
    ] },
    { title: "Obligations du Client", blocks: [
      { p: `Le Client s'engage à : ${isStay ? "transmettre chaque réservation dès sa confirmation ; maintenir le logement équipé et assuré pour la location de courte durée ; " : ""}${isHome ? "informer les occupants du contrat et de leurs obligations (ranger la vaisselle et les effets personnels avant le passage, laisser l'accès aux parties communes) ; " : ""}maintenir les locaux dans un état permettant l'exécution normale des prestations ; ranger les objets personnels, les objets de valeur et les documents sensibles ; signaler au Prestataire toute contrainte particulière (travaux, événement, consignes du site) ; l'informer à l'avance de tout changement d'horaires ou de conditions d'accès ; désigner un interlocuteur joignable ; payer le prix aux échéances convenues.` }
    ] },
    { title: "Dispositions générales", blocks: [
      { h: "Signature électronique", p: "Les Parties acceptent de signer le contrat par voie électronique. Le document signé et son dossier de preuve ont la même valeur qu'un original papier (articles 1366 et 1367 du Code civil)." },
      { h: "Modification", p: "Toute modification du contrat fait l'objet d'un avenant écrit signé des deux Parties, sauf les ajustements de jours et d'horaires prévus à l'article 2." },
      { h: "Validité", p: "Si une clause du contrat est déclarée nulle, les autres clauses restent applicables. Le fait pour une Partie de ne pas se prévaloir d'une clause à un moment donné ne vaut pas renonciation à s'en prévaloir plus tard." },
      { h: "Cession", p: "Aucune Partie ne peut céder le contrat à un tiers sans l'accord écrit de l'autre, sauf en cas de cession de son fonds ou de son entreprise, dont elle informe l'autre Partie." }
    ] },
    { title: "Droit applicable et litiges", blocks: [
      { p: "Le contrat est soumis au droit français. En cas de différend, les Parties recherchent d'abord une solution amiable pendant trente (30) jours à compter de la notification écrite du différend. À défaut d'accord, le litige est porté devant le tribunal de commerce de Pontoise." }
    ] }
  ];
  return {
    title: "Contrat de prestation de services de nettoyage", subtitle: isStay ? "Ménage entre deux séjours — location de courte durée" : isHome ? "Entretien régulier de logement ou de colocation" : isShop ? "Entretien régulier de commerce" : "Entretien régulier de locaux professionnels", ref: i.ref,
    summary: [["Référence", i.ref], ["Durée", `${dur} mois`], ["Rémunération", priceLine]],
    parties: { provider, client: rep, place: `Les locaux : ${place}.` }, articles
  };
}

/** Catégorie probable d'un contrat existant (modifiable à la main au téléchargement). */
export function guessCategory(k: { label?: string | null; terms?: string | null; clients?: { kind?: string | null } | null }): ContractCategory {
  const t = `${k.label ?? ""} ${k.terms ?? ""}`.toLowerCase();
  if (/airbnb|séjour|sejour|conciergerie|location courte|booking/.test(t)) return /%|gestion/.test(t) ? "airbnb" : "airbnb_menage";
  if (/colocation|coliving|logement|appartement|résidence/.test(t)) return "logement";
  if (/commerce|boutique|magasin|optique|vitrine|restaurant/.test(t)) return "commerce";
  return "bureaux";
}
