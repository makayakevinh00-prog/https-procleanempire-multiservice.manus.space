# ProClean Nettoyeur — application native (Expo / React Native)

Vraie application iPhone et Android, à la place de la coque qui chargeait le site. Elle appelle les mêmes fonctions de la base Supabase que le site (`cleaner_*`), avec le lien personnel du nettoyeur comme clé.

## Écrans (première version)
- Connexion par lien personnel (stocké dans le trousseau sécurisé du téléphone)
- **Mes ménages** : liste, détail, arrivée, photos avant/après (caméra), fin de ménage
- **Disponibles** : passer en ligne, accepter un ménage (badge sur l'onglet, retour haptique)
- **Gains** : aujourd'hui, semaine, à payer, demande de virement, historique
- **Profil** : notifications iPhone (jeton Apple enregistré comme sur le site), déconnexion

## Lancer en développement
1. `cp .env.example .env` et renseigner `EXPO_PUBLIC_SUPABASE_ANON_KEY` (la même clé publique que le site).
2. `npm install` puis `npx expo start` (application Expo Go sur le téléphone, ou simulateur).

## Envoyer à Apple (par Kevinh, avec son compte)
1. Compte Expo + `npm i -g eas-cli` puis `eas login`.
2. `eas build --platform ios` (identifiant `com.procleanempire.nettoyeur`, comme l'application actuelle).
3. `eas submit --platform ios` : l'envoi passe par App Store Connect, où tu te connectes toi-même.

## Pas encore fait
Position en continu, formation et vérification d'identité, suivi des draps, IBAN, messages, version Android testée, icône et écran de démarrage définitifs. Les notifications doivent être testées sur un vrai iPhone.
