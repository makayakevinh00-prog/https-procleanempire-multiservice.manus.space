-- Annule 0110 : remet partner_client comme avant (sans contrôle d'abonnement) et retire les colonnes d'abonnement.
create or replace function partner_client(p_secret text) returns uuid language plpgsql stable security definer set search_path = public as $$
begin
  return partner_client_raw(p_secret);
end $$;
revoke all on function partner_client(text) from public, anon, authenticated;
drop function if exists partner_billing(text);
drop function if exists automation_partner_billing_set(text, uuid, text, text, text, timestamptz, timestamptz);
-- partner_client_raw est conservée : elle contient désormais l'ancien corps de partner_client.
drop function if exists partner_can_use(uuid);
alter table partner_access drop column if exists sub_status, drop column if exists trial_ends_at, drop column if exists current_period_end,
  drop column if exists stripe_customer_id, drop column if exists stripe_subscription_id;
