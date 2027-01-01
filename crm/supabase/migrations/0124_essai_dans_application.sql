-- 0124 — Le mois d'essai s'active depuis l'espace, une seule fois, y compris dans l'application iPhone (01/01/2027).
-- NON APPLIQUÉE en production : à lancer seulement après le go explicite de Kevinh, après la 0123.
-- Une fonction ajoutée, aucune table ni donnée existante touchée. Aucun paiement ici : la carte s'enregistre sur le site (Stripe).
-- Un compte offert, géré par une conciergerie, déjà client Stripe ou ayant déjà eu son essai n'est jamais modifié.
create or replace function partner_trial_start(p_secret text) returns jsonb language plpgsql security definer set search_path = public as $$
declare cid uuid := partner_client_raw(p_secret); fin timestamptz;
begin
  update partner_access set sub_status = 'essai', trial_ends_at = now() + interval '30 days'
    where client_id = cid and sub_status = 'aucun' and trial_ends_at is null and stripe_customer_id is null and managed_by is null
    returning trial_ends_at into fin;
  return jsonb_build_object('started', fin is not null, 'trial_ends_at', fin);
end $$;
revoke all on function partner_trial_start(text) from public;
grant execute on function partner_trial_start(text) to anon, authenticated;
