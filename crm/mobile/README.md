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

## Version iPhone : état au 1er décembre 2026
Le projet Xcode est dans `mobile/ios` (déjà généré). Les textes d'autorisation (caméra, micro, position, photos) et le relais des notifications sont en place.

### Sur le Mac
```
cd mobile
npm install
npx cap sync ios
npx cap open ios
```
Dans Xcode, cible « App » :
1. Signing & Capabilities : choisir l'équipe (compte développeur activé), identifiant `com.procleanempire.nettoyeur`.
2. « + Capability » : ajouter **Push Notifications**.
3. Icône : `npx @capacitor/assets generate --ios` (source `public/icons/icon-512.png`).
4. Product › Archive, puis Distribute App › App Store Connect.

### Notifications (côté serveur)
L'application iPhone ne reçoit pas les notifications du navigateur : le site les envoie par le service d'Apple.
Réglages à ajouter dans Vercel une fois le compte Apple activé (clé « APNs » créée dans Certificates, Identifiers & Profiles › Keys) :
`APNS_KEY` (contenu du fichier .p8), `APNS_KEY_ID`, `APNS_TEAM_ID`. Pour une version de test : `APNS_ENV=sandbox`.
Sans ces réglages, le nettoyeur reste prévenu par e-mail.

### Android
Les notifications de l'application Android ne sont pas encore branchées (à faire avec Firebase).

## Envoi à Apple sans Mac (GitHub Actions)
Le workflow `.github/workflows/ios-testflight.yml` archive l'application sur un Mac fourni par GitHub et l'envoie à App Store Connect (TestFlight).
Prérequis (à faire par le titulaire du compte Apple) :
1. Compte Apple Developer activé (99 €/an).
2. App Store Connect › Apps › « + » : créer l'app « ProClean Nettoyeur », identifiant `com.procleanempire.nettoyeur`.
3. App Store Connect › Utilisateurs et accès › Intégrations › Clés : créer une clé (rôle « App Manager »), noter l'Issuer ID et le Key ID, télécharger le .p8.
4. GitHub › Settings › Secrets and variables › Actions : ajouter `APPLE_TEAM_ID`, `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8` (contenu complet du .p8).
5. GitHub › Actions › « iPhone — envoi vers App Store Connect » › Run workflow.
Ensuite, dans App Store Connect : choisir le build, remplir la fiche (`store/fiche-stores.md`), fournir le compte de démonstration, puis « Envoyer pour examen » (délai d'examen d'Apple : en général 1 à 3 jours).
