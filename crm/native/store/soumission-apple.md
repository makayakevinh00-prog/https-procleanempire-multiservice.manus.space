# Envoi à Apple — version 2.1 (rien n'est envoyé : textes à relire)

Description, catégorie et déclarations : `../../mobile/store/fiche-stores.md` (toujours valables).

## À vérifier sur un vrai iPhone avant l'envoi
- [ ] Ouverture, écran de démarrage, logo 3D en haut de l'accueil et de la connexion
- [ ] Connexion par code reçu par e-mail, puis par mot de passe ; fermer et rouvrir : toujours connecté
- [ ] Mise en ligne, position, demande reçue, « J'accepte », « Passer »
- [ ] « Je pars », itinéraire (Plans, Waze, Google Maps), arrivée
- [ ] Film d'arrivée : images nettes, envoi, liste des tâches ; film de fin ; écran qui reste allumé
- [ ] Film interrompu par un appel ou un refus de la caméra : message clair, on peut recommencer
- [ ] Notification reçue application fermée, et ouverture du bon écran
- [ ] Photo de profil (appareil et photothèque), identité, examen, certificat, facture
- [ ] Mode avion : message clair, puis « Réessayer »
- [ ] Déconnexion et suppression du compte de démonstration
- [ ] Espace client : connexion, ménages, logements, dates bloquées, message, photos de référence, facture en PDF, paiement
- [ ] VoiceOver sur l'accueil et une demande ; petit iPhone (SE) et grand iPhone

## Compte pour les relecteurs d'Apple
Prévoir deux comptes : un nettoyeur et un client.
Créer un compte nettoyeur de démonstration avec un mot de passe (Apple ne peut pas recevoir le code par e-mail) et un ménage à une adresse fictive. Ne jamais écrire ce mot de passe dans ce dépôt.

## Réponse à Apple (anglais)
> Hello,
>
> Version 2.1 is a new app that replaces the previous build. The earlier version displayed our website inside the app; this one does not. Every screen is now drawn with native iOS components (React Native). There is no web view for the app's screens.
>
> PCE is the app of ProClean Empire, a French cleaning company. It serves two kinds of users, who sign in on the same screen: independent cleaners, and our clients (property owners and managers). A cleaner goes online, receives cleaning requests nearby, accepts a job, travels to the address, films the apartment on arrival and at the end, completes a checklist and is paid by bank transfer. A client follows the cleanings of their properties, gives access instructions, exchanges messages with us and sees their invoices.
>
> - Camera: the cleaner films inside the app. The app takes still images (about one every 2.5 seconds) and uploads only those images, never video or audio.
> - Location: used only while the app is open, to show nearby requests and share the arrival time. No background location.
> - Notifications: new requests and reminders, sent through APNs.
> - Account deletion: Profil > "Supprimer mon compte". It is immediate.
> - Payments: no digital goods and no in-app purchase. Cleaners are paid by bank transfer, and clients can pay invoices for cleanings already ordered: these are real-world services (guideline 3.1.3(e)).
> - Images are analysed by an AI service to help with the cleaning; a person at the company reviews the result.
>
> Demo account: see the App Review Information section (e-mail and password). The demo job uses a fictitious address.
>
> Best regards,
> ProClean Empire
