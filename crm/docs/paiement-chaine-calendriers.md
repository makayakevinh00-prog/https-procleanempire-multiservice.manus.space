# Paiement en ligne, chaîne complète et calendriers

## Ce qui change
1. **Paiement en ligne des factures (0119)** : chaque facture envoyée peut porter un lien signé vers `/payer/…`, puis la page Stripe. Le montant vient toujours de la base. Désactivé par défaut (Paramètres › Paiement en ligne des factures).
2. **Ménage validé → facture → paie (0120)** : un ménage validé sans intervention en crée une, donc il est facturé. Deux créations de paiements simultanées ne paient plus deux fois. Le passé n'est pas modifié.
3. **Calendriers (0121)** : tous les calendriers d'un logement sont lus toutes les 30 minutes (avant : seulement le principal) ; lire l'un n'annule plus les séjours de l'autre. Les ménages sont créés et proposés 6 mois à l'avance (avant : 2). Un seul ménage par départ. Un séjour réapparu remet son ménage en ligne, sauf si le ménage a été annulé à la main. Un logement sans prix est signalé en rouge dans Conciergerie.

## Mise en ligne
1. Sauvegarde de la base.
2. Appliquer 0119, 0120, 0121 dans cet ordre, puis déployer le site.
3. Dans Stripe, l'adresse `/api/stripe/webhook` doit recevoir : `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `payment_intent.succeeded`, `payment_intent.payment_failed`, `charge.dispute.created`.
4. Activer le paiement en ligne seulement après un essai réussi.

## Retour arrière
Désactiver le paiement en ligne, redéployer la version précédente, puis au besoin `0121_down.sql`, `0120_down.sql`, `0119_down.sql`. Les données créées sont conservées.

## Essai complet (base de test, Stripe en mode test)
Réservation dans un calendrier → ménage proposé dans l'application → accepté, fait, validé → facture envoyée avec son lien → payée par carte de test → facture « payée » → paiement du nettoyeur créé une seule fois.
