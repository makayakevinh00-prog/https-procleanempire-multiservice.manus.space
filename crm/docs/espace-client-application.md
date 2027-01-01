# L'espace des propriétaires et conciergeries dans l'application PCE

Cinq écrans dessinés pour l'iPhone : **Accueil, Ménages, Logements, Équipe, Ma marque**. Même langage que PCE Gestion (`native/src/natif`), aux couleurs de la conciergerie.

- Données et actions : les mêmes que le site. Aucune nouvelle règle en base.
- Nouveau compte : l'accueil guide en trois étapes (logement, calendrier, équipe).
- Une erreur s'affiche dans le formulaire et rien de ce qui est écrit n'est perdu.
- Le reste (calendriers, factures, linge détaillé, photos de référence, pièces de l'équipe) ouvre la page du site dans l'application, avec la même barre en bas.
- La page du site prend aussi le relais si l'espace n'est pas activé, s'il est géré par une conciergerie, ou si la base est plus ancienne (`donnees.ts`, `lit`).
- Sur le site seulement : la clé pour brancher un logiciel, et tout paiement (règle d'Apple).

Fichiers : `native/src/ecrans/client/*`, `native/src/natif/{barre-client,champs}.tsx`, `native/src/pont/partner-dock.tsx`. Essai sur iPhone simulé : données inventées (`demo.ts`), jamais dans une vraie fabrication.

**Ordre de mise en ligne** : le site d'abord (l'activation de l'essai et la marque passent par lui), puis l'application.
