# Brouillon de réponse au Resolution Center d'Apple (à relire et envoyer par Kevinh)

Rien n'est envoyé : texte à copier dans App Store Connect > Resolution Center, une fois la nouvelle version envoyée. Compléter les passages entre crochets.

---

Hello,

Thank you for your review. We have prepared a new build (version 1.0, build [N]) and would like to clarify what the app does and what we changed.

**What the app is**
ProClean Nettoyeur is a work tool for independent cleaners who work with ProClean Empire (a French cleaning company). A cleaner receives short-term-rental cleaning requests near them, accepts a job, travels to the address, films the apartment on arrival and at the end, ticks off the checklist, and gets paid by bank transfer. Accounts are created by invitation and validated by the company.

**How it is built**
The app is an iOS app built with Capacitor. Its screens are served from our own web back office (https://proclean-crm.vercel.app/nettoyeur) and displayed in the app. We want to be transparent about this. The app uses these device features:
- Push notifications through APNs: the app registers for remote notifications and our server sends alerts (new request nearby, reminders). The Push Notifications capability is now enabled in the build.
- Location (when in use only): used while the app is open to show requests near the cleaner, to compute the arrival time after the cleaner taps "Je pars", and to detect arrival on site. We do not use background location and the app declares no background modes.
- Camera: the cleaner films the apartment inside the app with the live camera; the app takes still images from the stream (about one every 2.5 seconds) and uploads only those images, not the video and not any audio.
- Photo picker (native): the profile photo is chosen with the native iOS picker (camera or photo library) through the Capacitor Camera plugin.
Purpose strings for camera, microphone, location and photos are in the Info.plist and written in French, the language of the app and its users.

**What we changed for this submission**
1. Push Notifications entitlement (aps-environment) added.
2. Privacy manifest (PrivacyInfo.xcprivacy) added, matching the data the app collects. No tracking.
3. Minimum iOS version raised to 15.0.
4. Native photo picker added for the profile photo.
5. The privacy policy (https://proclean-crm.vercel.app/confidentialite) was rewritten to describe location, camera, photos, push notifications and the AI analysis of images.
6. Account deletion is available in the app: Profile > "Supprimer mon compte" (processed within 30 days).

**AI analysis**
Images taken from the film are analysed by a third-party AI service to check the cleaning and flag a missing or damaged item. The result is only a flag; a person from the company reviews it. This is described in the privacy policy.

**Payments**
The app does not sell digital goods and has no in-app purchase. Cleaners are paid for real-world services by bank transfer outside the app.

**Demo account for review**
Access link: [LIEN D'ACCES DU COMPTE DEMO, à ajouter par Kevinh]
This is a demo cleaner account with sample jobs at a fictitious address (no real person or address). Steps: open the link, tap "En ligne" and allow location and notifications; open a job in "Missions"; tap "Je pars", then allow the camera and tap "Filmer" to record the apartment, then "Terminer le film". [Add the 3-minute screen recording link or attachment.]
Notes: push notifications reach a device only after the APNs key is set on our server; [confirm before sending].

We acknowledge that most screens are web content. We believe the app goes beyond a website because it relies on push notifications, device location, the live camera capture workflow and the native photo picker, and is designed for a specific professional use that is not available as a simple bookmark. We are happy to provide anything else you need.

Best regards,
ProClean Empire
contact@procleanempire.com
