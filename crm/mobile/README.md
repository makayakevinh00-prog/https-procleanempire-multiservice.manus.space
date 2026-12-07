# Application ProClean Nettoyeur — Android et iPhone

Ce dossier emballe le site `/nettoyeur` dans une application, avec Capacitor. Il n'est pas compilé par le site (le site est sur Vercel).

## Ce que Kevinh doit faire lui-même
1. Compte Google Play Console (environ 25 €, une fois) : https://play.google.com/console
2. Compte Apple Developer (environ 99 €/an) : https://developer.apple.com/programs
3. Un Mac avec Xcode pour la version iPhone (ou un service de compilation en ligne).
4. Créer un compte nettoyeur de démonstration pour les relecteurs.

## Étapes techniques
```
cd mobile
npm install
npm run add:android      # puis npm run open:android, Android Studio
npm run add:ios          # puis npm run open:ios, Xcode (Mac)
```
- Icône et écran de démarrage : à générer depuis `public/icons/icon-512.png` (`npx @capacitor/assets generate`).
- Android : générer un bundle signé (.aab) et l'envoyer dans la Play Console.
- iPhone : archiver dans Xcode et envoyer vers App Store Connect.

## Points d'attention
- Apple refuse les simples sites emballés : l'application doit s'appuyer sur de vraies fonctions du téléphone (caméra pour le film, position, notifications push). Prévoir un passage par les plugins Capacitor (caméra, notifications) avant l'envoi à Apple.
- Suppression de compte dans l'application : faite (Profil › Supprimer mon compte).
- Textes et déclarations des stores : `store/fiche-stores.md`.

## Version iPhone : état au 7 décembre 2026 (préparation de la nouvelle soumission Apple)
Le projet Xcode est dans `mobile/ios`. Déjà fait dans le code :
- Push Notifications : fichier `App/App.entitlements` (`aps-environment`), branché au projet (CODE_SIGN_ENTITLEMENTS + capacité). Xcode passe la valeur en « production » tout seul à l'archive.
- `App/PrivacyInfo.xcprivacy` : données collectées déclarées d'après le code (nom, e-mail, téléphone, adresse, position précise, photos/vidéos, contenu envoyé, IBAN, identifiant de compte, jeton de notification). Aucun suivi. Aucune API « à raison requise » dans le code de l'app.
- iOS minimum : 15.0 (projet Xcode et Podfile). Depuis iOS 15, la caméra du film est accordée sans question répétée par l'enveloppe Capacitor.
- Plugin Caméra (@capacitor/camera) utilisé pour la photo de profil (sélecteur natif : appareil photo ou photothèque).
- Textes d'autorisation en français : caméra, micro, position, photos, ajout de photos.
- Pas de `UIBackgroundModes` : la position n'est relevée qu'application ouverte, et les notifications affichées n'en demandent pas.

### Sur le Mac (à faire par Kevinh)
```
cd mobile
npm install
npx cap sync ios
cd ios/App && pod install && cd ../..
npx cap open ios
```
Dans Xcode, cible « App » :
1. Signing & Capabilities : choisir l'équipe (compte développeur activé), identifiant `com.procleanempire.nettoyeur`. Vérifier que « Push Notifications » apparaît (elle est déjà branchée).
2. Icône : `npx @capacitor/assets generate --ios` (source `public/icons/icon-512.png`).
3. Product › Archive, puis, dans l'Organizer, « Generate Privacy Report » pour contrôler la déclaration de confidentialité, puis Distribute App › App Store Connect.
4. App Store Connect : fiche « App Privacy » cohérente avec `PrivacyInfo.xcprivacy`, lien de confidentialité https://proclean-crm.vercel.app/confidentialite, compte démo et vidéo de démonstration (voir `store/reponse-apple-resolution-center.md`).

### Notifications (côté serveur)
L'application iPhone ne reçoit pas les notifications du navigateur : le site les envoie par le service d'Apple (`src/lib/marketplace/apns.ts`).
Réglages à ajouter dans Vercel une fois la clé APNs créée (Certificates, Identifiers & Profiles › Keys › Apple Push Notifications service) :
- `APNS_KEY` : contenu du fichier .p8 (les retours à la ligne peuvent être écrits `\n`)
- `APNS_KEY_ID` : identifiant de la clé (10 caractères)
- `APNS_TEAM_ID` : identifiant d'équipe Apple (10 caractères)
- `APNS_ENV` : `sandbox` pour une version lancée depuis Xcode ; à ne pas mettre (ou autre valeur) pour TestFlight et l'App Store (serveur de production)
- `APNS_BUNDLE_ID` : facultatif, vaut `com.procleanempire.nettoyeur` par défaut
Sans ces réglages, le nettoyeur reste prévenu par e-mail. Attention : une version lancée depuis Xcode donne un jeton « sandbox », une version TestFlight/App Store un jeton « production » ; un jeton ne marche que sur le serveur qui lui correspond.

### Android
Les notifications de l'application Android ne sont pas encore branchées (à faire avec Firebase).
