# ProClean CRM

CRM interne de ProClean Empire (remplace Axonaut) — Next.js 14 (App Router) · Supabase (PostgreSQL + Auth) · Tailwind · PDF via `pdf-lib`.
Application **séparée du site vitrine** (qui est à la racine du dépôt) : à déployer comme un second projet Vercel.

## Mise en service (≈ 15 min)

1. **Supabase** : créer un projet, puis dans *SQL Editor* exécuter dans l'ordre
   `supabase/migrations/0001_schema.sql` puis `supabase/seed.sql` (idempotent).
2. **Auth** : *Authentication → Users → Add user* (`contact@procleanempire.com` + mot de passe), puis
   *Authentication → Sign In / Providers* → **désactiver « Allow new users to sign up »**.
   La base n'autorise de toute façon que l'e-mail `app_settings.owner_email` (RLS).
3. **Vercel** : *New Project* → même dépôt → **Root Directory = `crm`** → variables d'environnement de `.env.example`
   (`SUPABASE_SERVICE_ROLE_KEY` : serveur uniquement).
4. **Paramètres** (`/parametres`) : SIRET, TVA, IBAN (pied de facture), coûts horaires, seuils.
5. **Contrats** : renseigner *heures par intervention* et *fréquence* — les données initiales ne les contiennent pas,
   le tableau de recrutement signale les sites incomplets au lieu d'inventer des heures.

En local : `cp .env.example .env.local`, `npm install`, `npm run dev` (port 3100). Tests : `npm test`.

## Règles métier et où elles sont appliquées

| Règle | Application |
|---|---|
| Facture jamais émise sans validation manuelle | Contraintes SQL `invoice_requires_validation` / `invoice_draft_is_clean` + RPC `validate_invoice` : aucune route (même l'API) ne peut sortir une facture de « brouillon » sans `validated_at` + numéro |
| Numérotation `F-2026-001`, sans trou | Numéro attribué **à la validation** (compteur atomique) ; facture validée = immuable (lignes verrouillées, suppression interdite → annulation avec motif) |
| Contacts réservés | Badge rouge partout ; confirmation explicite (case) pour toute action ; **relance automatique refusée par la base** ; jamais de rapprochement bancaire automatique |
| Relance : vérifier l'historique | RPC `register_reminder` : refuse si relance récente (délai configurable) sauf forçage manuel explicite ; compteur + date mis à jour atomiquement ; e-mail raté → relance annulée (`undo_reminder`) |
| Montant > 1500 € HT | Confirmation explicite (seuil configurable) à la conversion devis→facture et à la validation ; pas de relance auto au-dessus du seuil |
| Devis → facture | Crée un **brouillon** ; validation manuelle ensuite |

## Qonto

`/paiements` → « Synchroniser Qonto » (et cron quotidien). Variables : `QONTO_ACCESS_TOKEN` (OAuth Bearer)
**ou** `QONTO_ORGANIZATION_SLUG` + `QONTO_SECRET_KEY` (clé API historique). Seuls les virements **certains**
(n° de facture dans le libellé + montant exact, hors contact réservé) sont rapprochés automatiquement ; les autres
sont proposés pour confirmation en un clic.

## Crons Vercel (`vercel.json`)

Deux passages : `/api/cron/daily` (18:00 UTC, décrit plus bas) et `/api/cron/sauvegarde` (02:30 UTC). Ils exigent `Authorization: Bearer $CRON_SECRET`
(Vercel l'ajoute automatiquement si `CRON_SECRET` est défini). Les relances automatiques sont **désactivées par défaut**.

## Sauvegarde automatique

Chaque nuit, une copie chiffrée de toutes les tables part par e-mail à `MAIL_ADMIN` ; le dimanche, les photos en plus.
Un échec apparaît dans « Actions à faire », une réussite dans le Journal.

- `BACKUP_KEY` (Vercel, production) : phrase secrète d'au moins 20 caractères. **Gardez-la aussi hors de Vercel** : sans elle, aucune copie ne s'ouvre. Si vous la changez, gardez l'ancienne pour les anciennes copies.
- Restaurer : `scripts/restaurer-sauvegarde.ts` (mode d'emploi en tête du fichier), sur la base de test d'abord. Base neuve : appliquer d'abord les migrations.
- Non inclus : les comptes de connexion (`auth`, à recréer) et les codes temporaires. Après une restauration complète, `automation_secret` est nouveau : reporter sa valeur dans `AUTOMATION_SECRET`.

## Identité visuelle

Couleurs du logo et du site : bleu royal `#004aad` (actions, graphiques), bleu nuit `#14213d` (menu, titres), accent clair `#5b9bff`. Les variables sont dans `src/app/globals.css` ; les réutiliser plutôt que d'écrire de nouveaux codes couleur.
Écritures : celle du site pour tout le texte, Cinzel (proche du logo) seulement pour le nom et les titres (`.pce-brand`, `.pce-title`).
Relief : sur l'accueil et les pages de connexion (`porte.tsx`) seulement (`logo-3d.tsx`, attribut `data-tilt`, `fete.tsx`), en CSS, sans bibliothèque 3D.
Application des nettoyeurs : `CLEANER_CSS` (`src/components/agent/theme.ts`) reprend ces couleurs ; les espaces agents, linge et conciergeries gardent `FIELD_CSS`.
Navigation : `nav-pending.tsx` fait réagir le menu et les onglets dès le clic et affiche une barre de progression. Toutes les animations s'arrêtent si l'appareil demande moins de mouvement.

## Contrôle des ménages par l'IA

- Clés (`src/lib/ai-key.ts`) : `ANTHROPIC_API_KEY`, puis `ANTHROPIC_API_KEY_NEW` si la première est refusée ou n'a plus de crédit.
- Arrivée : relevé et tâches, puis, en arrière-plan, 5 petits détails au plus (`/api/nettoyeur/details`). Une aide : ni tâche, ni reprise, ni message au client.
- Fin : seul un défaut certain demande une reprise. Un doute n'en demande pas, mais bloque la validation automatique et s'affiche à la direction. Les conseils de finition (3 au plus) ne changent rien au verdict.
- Film : la capture la plus nette de chaque tranche de 2,5 s est gardée (`src/lib/frame-quality.ts`), avec une alerte s'il fait trop sombre.

## Hypothèses à confirmer

- TVA 20 % par défaut (cohérent avec 129,17 € HT = 155 € TTC) ; modifiable ligne par ligne.
- Coûts de recrutement par défaut (indépendant 22 €/h ; salarié 12,02 € brut + 10 % congés + 42 % de charges) : **valeurs d'amorçage, à ajuster**.
- « Alerte impayés > X jours » = jours de retard **après échéance**.

## Automatisations (migrations 0002 et 0003)

Une seule tâche quotidienne (`/api/cron/daily`, 18 h UTC, compatible plan Vercel gratuit) :

1. **Dernier jour du mois** : une facture par client = forfaits mensuels des contrats actifs + passages du **planning** (réalisés, ou planifiés et passés selon le réglage). Brouillon dans tous les cas ; **émise et envoyée** seulement si : facturation auto activée (Paramètres) · case « envoi automatique » cochée sur le client · pas de contact réservé · montant ≤ seuil · e-mail connu · pas de contrat commencé/terminé en cours de mois · pas de facture déjà préparée pour ce mois.
2. **Envoi** des factures émises (le lendemain par défaut, pour laisser une fenêtre de relecture), PDF joint ; une facture n'est marquée envoyée qu'après succès de l'e-mail.
3. Relances de **factures impayées** et de **devis sans réponse** (désactivées par défaut, mêmes garde-fous qu'avant).
4. **Récapitulatif** envoyé à l'adresse de notification après chaque passage.

Aucune clé `service_role` : les tâches appellent des fonctions SQL protégées par `app_settings.automation_secret` (variable Vercel `AUTOMATION_SECRET`).
Test sans risque : `GET /api/cron/daily?dry=1&force=1&month=AAAA-MM` avec `Authorization: Bearer $CRON_SECRET`.

Variables à ajouter pour que les e-mails partent : `RESEND_API_KEY` (et `MAIL_FROM` si besoin). Sans elle, rien n'est envoyé et le CRM le signale.

Demandes de devis du site : `POST /api/inbound/quote-request`, requête signée HMAC (`x-timestamp` + `x-signature`, clé `INBOUND_SECRET`) ; suivi client : `/suivi/<numéro>?t=<jeton>` et `GET /api/public/requests/<numéro>`. Voir `docs/api-site.md`. Côté site vitrine : variables `CRM_INBOUND_URL` et `CRM_INBOUND_SECRET`.
