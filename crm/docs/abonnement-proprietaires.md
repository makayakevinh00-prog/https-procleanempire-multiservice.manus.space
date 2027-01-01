# Abonnement des conciergeries et propriétaires

- **À l'inscription : aucun prix, aucune carte.** La personne crée son espace et entre dedans.
- **Dans l'espace, elle active son mois d'essai**, une seule fois par compte :
  - sur le site, elle choisit sa formule et enregistre sa carte ; rien n'est prélevé pendant l'essai, le premier prélèvement part tout seul à la fin ;
  - dans l'application iPhone, elle l'active sans carte ni prix affiché (règle d'Apple). Un e-mail lui donne le lien pour enregistrer sa carte sur le site ; la date de fin d'essai ne change pas. Sans carte, rien ne peut être prélevé : l'espace se met en pause à la fin (2 jours de marge), données conservées.
- Ensuite, au choix : **99 € TTC par mois**, ou **l'année en une fois : 1 009,80 € TTC** (douze mois moins 15 %, au lieu de 1 188 €). La remise est réglée à un seul endroit, `REMISE_ANNUELLE`.
- Renouvellement automatique dans les deux cas. Résiliation, carte et factures : « Gérer mon abonnement ».
- Les comptes déjà ouverts restent « offerts » : rien ne change pour eux.
- Le paiement se fait sur le site, jamais dans l'application iPhone.

## Prix

Affichés depuis `src/lib/plans.ts`, débités par Stripe. Deux prix récurrents en euros, repérés par leur clé de recherche :

| Formule | Clé de recherche | Montant | Période |
|---|---|---|---|
| Mensuelle | `proclean_partner_monthly` | 99,00 € | mois |
| Annuelle | `proclean_partner_yearly` | 1 009,80 € | an |

Si le prix Stripe manque ou diffère de celui affiché, la page de paiement ne s'ouvre pas et un message le dit : personne n'est débité d'un autre montant.

## Inviter son entreprise de ménage ou un indépendant

Rubrique « Mon équipe », ouverte aux propriétaires comme aux conciergeries (migration `0123`). Le SIRET est contrôlé, l'invitation part par e-mail, la personne utilise l'application PCE et ne voit que les ménages de celui qui l'invite. Elle est payée directement par lui.

Limite connue : une adresse e-mail déjà inscrite dans le réseau ne peut pas encore rejoindre une équipe privée avec la même adresse.

## Mise en service

1. Créer le prix annuel dans Stripe.
2. Sauvegarde, puis migrations dans l'ordre : `0106` (l'équipe propre, gardée de côté jusqu'ici et jamais appliquée), `0123`, `0124`, `0125`. Retours arrière dans l'ordre inverse. Attention : `0106_down.sql` supprime les équipes saisies ; après les premières invitations, revenir seulement jusqu'à `0123`.
3. Mettre le site en ligne.

`0125` corrige `0106` : changer l'équipe d'un logement ne touche plus à la paie ni à la facture d'un ménage déjà pris par le réseau. Ne jamais appliquer `0106` sans elle.
