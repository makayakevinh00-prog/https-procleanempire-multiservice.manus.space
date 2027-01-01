-- Retour arrière de 0119 : les paiements déjà enregistrés sont conservés.
drop function if exists record_online_payment(uuid, text, numeric);
drop index if exists payments_stripe_reference_key;
alter table app_settings drop column if exists online_payment_enabled;
