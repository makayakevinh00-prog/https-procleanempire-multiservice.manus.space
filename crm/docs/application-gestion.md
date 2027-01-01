# PCE Gestion : le CRM en application iPhone

Deux applications sortent du même dossier `native/` :

| Application | Pour qui | Icône |
| --- | --- | --- |
| **PCE** | nettoyeurs, propriétaires, conciergeries | fond bleu roi |
| **PCE Gestion** | dirigeant et équipe (le CRM) | fond bleu nuit, bandeau « GESTION » |
| le site | tout le monde | fond blanc |

`EXPO_PUBLIC_APP=gestion` fabrique PCE Gestion ; sans cette variable, c'est PCE, inchangée. Les images se refont avec `node scripts/logo.mjs icones`.

## Ce qui est natif
- **Accueil** (`native/src/ecrans/accueil.gestion.tsx`) : immeuble 3D du logo, une tour par mois de chiffre d'affaires ; anneaux ; semaine en relief ; chiffres qui défilent.
- **Cadre** (`native/src/natif/`) : barre flottante en verre, menu en feuille, ressorts, vibrations.
- « Réduire les animations » et la taille du texte réglées sur l'iPhone sont respectées.
- Les chiffres viennent de `src/lib/accueil.ts`, partagé avec la page d'accueil du site.

Les autres écrans (clients, planning, missions, factures, messages, recherche) affichent les pages du site dans ce cadre. Le reste du CRM s'ouvre sur le site (petite flèche dans le menu).

## Données et droits
- L'application lit la base avec le compte connecté : mêmes règles ligne par ligne que le site. Aucune clé du serveur n'est embarquée.
- Les actions passent par `POST /api/crm/app`, avec le jeton dans l'en-tête. Liste fermée dans `src/lib/crm-app.ts` ; chaque action refait son contrôle de droits.
- Ce qui part chez un client, touche à l'argent ou efface demande toujours une confirmation.
- Les e-mails rédigés par l'assistant ne s'approuvent que sur le site (`tests/agent-mail-guard.test.ts`).
- Réponse perdue : l'application demande de vérifier avant de recommencer, elle ne relance jamais seule.
- Réseau coupé : un message, jamais de faux zéros.

## Avant de la fabriquer
1. Mettre en ligne `/api/crm/app` (sans elle, l'application lit mais n'agit pas).
2. Créer la fiche « PCE Gestion » dans App Store Connect (`com.procleanempire.gestion`).

## Retour arrière
Aucune modification de la base. Revenir au déploiement précédent du site suffit ; l'application PCE n'en dépend pas.

## Écrans rapides : clients, planning, factures

Trois écrans dessinés pour l'iPhone (`native/src/ecrans/*.gestion.tsx`), avec les briques communes de `native/src/natif` (`scene.tsx`, `tours.tsx`).

- **Clients** : les plus importants en cartes qui tournent, recherche immédiate, appel et Messages depuis la liste.
- **Planning** : la semaine en relief (glisser pour changer de semaine), la journée passage par passage, « réalisé » d'un geste.
- **Factures** : ce qui doit rentrer et quand, puis chaque facture avec son parcours (créée, envoyée, ouverte, payée).

Rien n'est retiré : dès qu'une demande sort de ces écrans (formulaire d'ajout, filtre rare, « liste complète »), la page entière du CRM s'affiche (`RAPIDES` dans `routes.gestion.ts`). Les totaux des factures viennent de `src/lib/factures-liste.ts`, partagé avec le site. Enregistrer un paiement, supprimer un passage ou tout marquer réalisé demande toujours une confirmation. « Écrire dans Messages » prépare un texte ; rien ne part sans appuyer sur Envoyer.
