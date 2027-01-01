# PCE — application iPhone et Android (Expo / React Native)

L'application affiche **les écrans du site lui-même** (`../src/app/nettoyeur`, `../src/app/partenaire`, `../src/app/connexion` et leurs composants) avec de vrais composants natifs : mêmes textes, mêmes couleurs, mêmes étapes, même logo 3D. Un changement fait sur le site arrive dans l'application à la prochaine version, sans être réécrit.

Ce n'est pas un site affiché dans une fenêtre : il n'y a aucune vue web pour les écrans, chaque texte, bouton et champ est un composant du téléphone.

## Comment c'est fait
- `metro.config.js` : lit les fichiers du site tels quels et remplace ce qui n'existe que dans un navigateur ou sur le serveur. Le code du serveur est refusé à l'assemblage.
- `src/pont/` : le pont. `tw.ts` traduit les classes de mise en forme, `dom.tsx` dessine les balises, le reste remplace Next, les icônes, le navigateur, les cookies (trousseau sécurisé du téléphone).
- `src/ecrans/` : adresses des pages, affichage d'une page, caméra du film (images nettes toutes les 2,5 s, mêmes réglages que le site).
- Données : lues avec les mêmes fonctions `cleaner_*` que le site. Actions : une seule adresse du site, `/api/nettoyeur/app`, qui n'accepte que la liste de `../src/lib/app-actions.ts`.
- Logo 3D : `scripts/logo.mjs` filme le logo du site (en-tête, connexion) et en tire l'icône et l'écran de démarrage. `scripts/icones.mjs` copie les icônes du site.

## Différences voulues avec le site
- Listes de choix et dates : sélecteurs du téléphone.
- Espace client : couleurs PCE pour tous, trajet ouvert dans Plans, planning redessiné ; marque et clé d'API dans le navigateur ; aucun lien vers l'abonnement.
- Facture en PDF : la phrase parle du bouton Partager au lieu du menu du navigateur.
- Titres sur deux lignes : la coupure peut tomber un mot plus loin.

## Vérifier
```bash
npm install
```
```bash
npx tsc --noEmit
```
```bash
npx expo export --platform ios
```
Les tests `../tests/app-native-identique.test.ts` et `../tests/app-actions.test.ts` échouent si le site change d'une façon que l'application ne sait pas suivre (page, couleur, action, icône, mise en forme, réglage du film).

## Fabrication sur un Mac prêté par GitHub
- `ios-verification.yml` : à chaque PR qui touche l'application, elle est construite, ouverte dans un iPhone simulé (capture à télécharger dans la page du contrôle) et préparée pour un vrai iPhone. Aucun secret.
- `ios-testflight.yml` : envoi vers TestFlight, seulement quand la branche `envoi/testflight` est poussée. La version est réservée à l'essai interne : elle ne peut pas partir en validation.
- Les deux passent par `scripts/ios-ci.sh`. Ni Mac, ni compte Expo.

## Envoyer à Apple (par Kevinh, avec ses comptes)
1. Une fois : clé App Store Connect (Utilisateurs et accès › Intégrations, accès Admin, nécessaire pour la signature automatique), puis quatre secrets dans les réglages du dépôt : `APPLE_TEAM_ID`, `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`. Jamais dans le code ni dans une conversation.
2. Envoi vers TestFlight, puis essai sur un vrai iPhone (liste dans `store/soumission-apple.md`).
3. Pour la vraie sortie : retirer `testFlightInternalTestingOnly`, renvoyer une version, puis demander la validation depuis App Store Connect.

`ios-testflight.yml` visait l'ancienne coque (`../mobile`), qui porte le même identifiant : elle n'est plus envoyée. L'ancien fichier reste dans l'historique.
