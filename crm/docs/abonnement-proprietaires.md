# Abonnement des conciergeries et propriétaires

- **1 mois d'essai**, carte demandée au départ, rien de prélevé pendant l'essai. Un compte déjà client n'a pas de second essai.
- Ensuite, au choix : **99 € TTC par mois**, ou **l'année en une fois : 1 188 € TTC** (douze mois).
- Renouvellement automatique dans les deux cas. Résiliation, carte et factures : « Gérer mon abonnement ».
- Les comptes déjà ouverts restent « offerts » : rien ne change pour eux.
- Le paiement se fait sur le site, jamais dans l'application iPhone.

## Prix

Affichés depuis `src/lib/plans.ts`, débités par Stripe. Deux prix récurrents en euros, repérés par leur clé de recherche :

| Formule | Clé de recherche | Montant | Période |
|---|---|---|---|
| Mensuelle | `proclean_partner_monthly` | 99,00 € | mois |
| Annuelle | `proclean_partner_yearly` | 1 188,00 € | an |

Si le prix Stripe manque ou diffère de celui affiché, la page de paiement ne s'ouvre pas et un message le dit : personne n'est débité d'un autre montant.

## Inviter son entreprise de ménage ou un indépendant

Rubrique « Mon équipe », ouverte aux propriétaires comme aux conciergeries (migration `0123`). Le SIRET est contrôlé, l'invitation part par e-mail, la personne utilise l'application PCE et ne voit que les ménages de celui qui l'invite. Elle est payée directement par lui.

Limite connue : une adresse e-mail déjà inscrite dans le réseau ne peut pas encore rejoindre une équipe privée avec la même adresse.

## Mise en service

1. Créer le prix annuel dans Stripe. 2. Sauvegarde, puis migration `0123` (retour arrière : `0123_down.sql`). 3. Mettre le site en ligne.
