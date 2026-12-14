# ProClean Direction (application native, Expo)

Deuxième application, séparée de l'app Nettoyeur (autre identifiant : com.procleanempire.direction).
Version 1, lecture seule : Aujourd'hui, Planning, Factures à encaisser, Clients.
Connexion : e-mail + mot de passe du CRM (compte patron). Les droits de la base décident de ce qui s'affiche.

## Lancer
cp .env.example .env   # EXPO_PUBLIC_SUPABASE_URL + EXPO_PUBLIC_SUPABASE_ANON_KEY (clé publique)
npm install && npx expo start

## Pas encore fait
Actions (relancer, valider, encaisser), demandes du site, devis, notifications, Face ID, icône dédiée.
