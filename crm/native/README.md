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

## Envoyer à Apple (par Kevinh, avec ses comptes)
1. Mettre d'abord le site en ligne avec la route `/api/nettoyeur/app` : sans elle, aucun bouton de l'application ne fonctionne.
2. `npx eas-cli login`, puis `npx eas-cli build --platform ios` (identifiant `com.procleanempire.nettoyeur`).
3. Essayer la version sur un vrai iPhone avec TestFlight (liste dans `store/soumission-apple.md`).
4. `npx eas-cli submit --platform ios`, puis envoi en validation depuis App Store Connect.

Le workflow `ios-testflight.yml` et le dossier `../mobile` concernent l'ancienne coque et ne servent pas ici.
