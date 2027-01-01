# PCE : une seule application pour les nettoyeurs et les clients

Une connexion commune, puis chacun arrive dans son espace. Le nettoyeur voit ses gains ; le client (propriétaire ou conciergerie) suit ses ménages et règle ses factures.

## Ce qui change
| Sujet | Fichiers |
|---|---|
| Nom « PCE » (identifiant technique inchangé) | `native/app.json`, textes du site |
| Espace client dans l'application | `native/src/ecrans/routes.ts`, `native/src/pont/*` |
| Barre du bas et page « Plus » de l'espace client | `src/components/partenaire/shell.tsx`, `plus.tsx`, `views.ts` |
| Factures du client : liste, PDF, paiement | `src/components/partenaire/factures.tsx`, `src/app/api/partenaire/facture/` |
| Étoiles de la semaine et du mois | `src/lib/etoiles.ts`, `src/components/nettoyeur/stars.tsx` |
| Écran « Réessayer » en cas de panne | `src/components/nettoyeur/error-screen.tsx`, `error.tsx` |

## Règles
- **Factures** : le client voit seulement ses propres factures, émises, et déjà envoyées ou payées. Un propriétaire invité par une conciergerie n'en voit aucune. Lecture seule : rien n'est créé ni modifié.
- **Payer** : le bouton n'existe que si le paiement en ligne est activé et s'il reste quelque chose à régler. Il ouvre la page de paiement existante.
- **Étoiles** : 3, 6 et 10 ménages faits (validés ou en cours de contrôle) dans la semaine ; 10, 20 et 30 dans le mois. Elles ne changent pas la paie.
- **Abonnement d'une conciergerie** : il se prend sur le site. L'application ne montre ni prix ni lien vers cet achat.
- **Marque et clé pour un logiciel** : ces réglages s'ouvrent dans le navigateur.

## Mise en ligne, dans cet ordre
1. Migration `0122_application_unique.sql` : elle ajoute deux fonctions de lecture et ne touche à aucune donnée.
2. Site.
3. Nouvelle version de l'application : elle a besoin des deux premiers.

Retour arrière : remettre la version précédente du site, puis `0122_down.sql`.

## Limites connues
- Les notifications du téléphone restent réservées aux nettoyeurs.
- Le trajet du nettoyeur s'ouvre dans Plans au lieu d'une carte dans la page.
