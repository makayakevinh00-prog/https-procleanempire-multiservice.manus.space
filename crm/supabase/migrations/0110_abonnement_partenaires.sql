-- 0110 — Abonnement des conciergeries et propriétaires : 7 jours d'essai avec carte, puis 99 € TTC par mois (08/12/2026).
-- NON APPLIQUÉE : à lancer seulement après le go explicite de Kevinh, après la 0104 à 0108.
-- Les comptes déjà existants passent en « offert » (rien ne change pour eux). Seuls les nouveaux comptes démarrent en « aucun » et passent par l'essai.
-- Un propriétaire invité par une conciergerie est inclus dans l'abonnement de sa conciergerie.
-- L'accès est coupé à la source : partner_client (utilisée par toutes les fonctions partner_*, y compris la clé d'API) refuse un compte sans abonnement valide.

alter table partner_access add column if not exists sub_status text not null default 'offert' check (sub_status in ('offert', 'aucun', 'essai', 'actif', 'impaye', 'annule'));
alter table partner_access add column if not exists trial_ends_at timestamptz;
alter table partner_access add column if not exists current_period_end timestamptz;
alter table partner_access add column if not exists stripe_customer_id text;
alter table partner_access add column if not exists stripe_subscription_id text;
-- Les lignes existantes viennent de recevoir « offert » ; les futurs comptes démarrent sans abonnement.
alter table partner_access alter column sub_status set default 'aucun';

-- Droit d'accès : abonnement actif, essai en cours (2 jours de marge si la notification de Stripe tarde), compte offert, ou fin de période déjà payée après une résiliation.
create or replace function partner_can_use(p_client uuid) returns boolean language plpgsql stable security definer set search_path = public as $$
declare a partner_access;
begin
  select * into a from partner_access where client_id = p_client;
  if not found then return false; end if;
  if a.managed_by is not null then return partner_can_use(a.managed_by); end if;
  return case a.sub_status
    when 'offert' then true
    when 'actif' then true
    when 'essai' then coalesce(a.trial_ends_at, now()) > now() - interval '2 days'
    when 'annule' then coalesce(a.current_period_end, now() - interval '1 day') > now()
    else false end;
end $$;
revoke all on function partner_can_use(uuid) from public, anon, authenticated;

-- Identification du compte par lien ou clé d'API, SANS contrôle d'abonnement (sert à afficher la page d'abonnement). Même corps que l'ancienne partner_client (0058).
create or replace function partner_client_raw(p_secret text) returns uuid language plpgsql stable security definer set search_path = public as $$
declare cid uuid; h text;
begin
  if p_secret is null then raise exception 'ACCES_REFUSE: lien ou clé invalide'; end if;
  h := encode(sha256(convert_to(p_secret, 'utf8')), 'hex');
  if p_secret ~ '^[0-9a-f]{64}$' then
    select client_id into cid from partner_access where token_hash = h and active;
    if cid is null then select a.client_id into cid from partner_access a join access_tokens t on t.subject_id = a.client_id and t.kind = 'partenaire' where t.token_hash = h and a.active; end if;
  elsif p_secret ~ '^pk_[0-9a-f]{48}$' then select client_id into cid from partner_access where api_key_hash = h and active;
  end if;
  if cid is null then raise exception 'ACCES_REFUSE: lien ou clé invalide'; end if;
  return cid;
end $$;
revoke all on function partner_client_raw(text) from public, anon, authenticated;

create or replace function partner_client(p_secret text) returns uuid language plpgsql stable security definer set search_path = public as $$
declare cid uuid := partner_client_raw(p_secret);
begin
  if not partner_can_use(cid) then raise exception 'ABONNEMENT: votre abonnement n''est pas actif : démarrez ou reprenez votre abonnement pour retrouver votre espace'; end if;
  return cid;
end $$;
revoke all on function partner_client(text) from public, anon, authenticated;

-- État de l'abonnement du compte (pour la page d'abonnement et le bandeau d'essai).
create or replace function partner_billing(p_secret text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare cid uuid := partner_client_raw(p_secret); a partner_access; c clients;
begin
  select * into a from partner_access where client_id = cid;
  select * into c from clients where id = cid;
  return jsonb_build_object('client_id', cid, 'name', c.name, 'email', c.email, 'kind', a.kind, 'managed', a.managed_by is not null,
    'status', case when a.managed_by is not null then 'inclus' else a.sub_status end, 'can_use', partner_can_use(cid),
    'trial_ends_at', a.trial_ends_at, 'current_period_end', a.current_period_end, 'has_customer', a.stripe_customer_id is not null,
    'customer_id', a.stripe_customer_id);
end $$;

-- Écriture de l'état d'abonnement par le serveur (notifications de Stripe), protégée par le secret d'automatisation.
create or replace function automation_partner_billing_set(p_secret text, p_client uuid, p_status text, p_customer text, p_subscription text, p_trial_end timestamptz, p_period_end timestamptz) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  perform automation_guard(p_secret);
  if p_status not in ('essai', 'actif', 'impaye', 'annule') then raise exception 'ARGUMENT: état d''abonnement inconnu'; end if;
  update partner_access set sub_status = p_status, trial_ends_at = coalesce(p_trial_end, trial_ends_at), current_period_end = coalesce(p_period_end, current_period_end),
    stripe_customer_id = coalesce(p_customer, stripe_customer_id), stripe_subscription_id = coalesce(p_subscription, stripe_subscription_id)
    where client_id = p_client and sub_status <> 'offert';
  return found;
end $$;

do $$ declare f text; begin
  foreach f in array array['partner_billing(text)', 'automation_partner_billing_set(text,uuid,text,text,text,timestamptz,timestamptz)'] loop
    execute format('revoke all on function %s from public', f);
    execute format('grant execute on function %s to anon, authenticated', f);
  end loop;
end $$;
