-- 0104 — CRM conciergerie en marque blanche (07/12/2026).
-- NON APPLIQUÉE : à lancer seulement après le go explicite de Kevinh. Uniquement des ajouts (tables, colonnes, fonctions),
-- plus une condition ajoutée à dispatch_eligible (un nettoyeur bloqué par un client ne reçoit plus ses ménages ; table vide = comportement inchangé).
--
-- 1. Comptes : une conciergerie ou un propriétaire crée lui-même son compte (partner_access.kind).
-- 2. Marque : logo, couleurs, nom affiché.
-- 3. Nettoyeurs : liste en direct, favoris, blocage — sans jamais montrer IBAN, SIRET, téléphone, rémunération ni marge.
-- 4. Calendriers : plusieurs calendriers par logement, blocages manuels, liens d'export à coller dans Airbnb / Abritel / Booking, doubles réservations.

-- ───────────────────────── 1. Comptes ─────────────────────────
alter table partner_access add column if not exists kind text not null default 'conciergerie' check (kind in ('conciergerie', 'proprietaire'));

-- Inscription publique (appelée par le serveur après contrôle du SIRET). L'accès est actif tout de suite : sans tarif fixé par ProClean, aucun ménage n'est publié.
create or replace function automation_partner_register(p_secret text, p jsonb, p_token_hash text) returns text language plpgsql security definer set search_path = public as $$
declare v_kind text := coalesce(nullif(p ->> 'kind', ''), 'conciergerie'); v_email text := lower(trim(coalesce(p ->> 'email', ''))); v_name text := trim(coalesce(p ->> 'name', ''));
        v_postal text := coalesce(p ->> 'postal_code', ''); v_siret text := nullif(regexp_replace(coalesce(p ->> 'siret', ''), '\s', '', 'g'), ''); cid uuid;
begin
  perform automation_guard(p_secret);
  if v_kind not in ('conciergerie', 'proprietaire') then raise exception 'ARGUMENT: type de compte inconnu'; end if;
  if v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_name) < 2 then raise exception 'ARGUMENT: nom et e-mail valides obligatoires'; end if;
  if v_postal !~ '^\d{5}$' then raise exception 'ARGUMENT: code postal à 5 chiffres obligatoire'; end if;
  if coalesce(p_token_hash, '') !~ '^[0-9a-f]{64}$' then raise exception 'ARGUMENT: jeton invalide'; end if;
  if v_kind = 'conciergerie' and v_siret is null then raise exception 'ARGUMENT: le SIRET est obligatoire pour une conciergerie'; end if;
  if exists (select 1 from clients where lower(email) = v_email) then return 'deja'; end if;
  if exists (select 1 from clients where lower(name) = lower(left(v_name, 120))) then raise exception 'ARGUMENT: un compte porte déjà ce nom : précisez-le (ville, forme juridique) ou connectez-vous'; end if;
  if (select count(*) from clients where source = 'inscription_partenaire' and created_at > now() - interval '1 day') >= 30 then raise exception 'ARGUMENT: trop d''inscriptions aujourd''hui, réessayez demain'; end if;
  insert into clients(name, kind, status, pipeline, address, postal_code, city, email, phone, siret, manager, source, notes)
  values (left(v_name, 120), case when v_kind = 'conciergerie' then 'entreprise' else 'particulier' end, 'actif', 'client_actif',
          left(nullif(trim(coalesce(p ->> 'address', '')), ''), 200), v_postal, left(nullif(trim(coalesce(p ->> 'city', '')), ''), 100), left(v_email, 200),
          left(nullif(trim(coalesce(p ->> 'phone', '')), ''), 40), v_siret, left(nullif(trim(coalesce(p ->> 'contact', '')), ''), 120), 'inscription_partenaire',
          'Compte créé par inscription publique (' || v_kind || ').')
  returning id into cid;
  insert into partner_access(client_id, kind, token_hash, token_set_at) values (cid, v_kind, p_token_hash, now());
  if v_kind = 'conciergerie' then insert into concierge_brand(client_id, display_name) values (cid, left(v_name, 60)) on conflict do nothing; end if;
  return 'ok';
end $$;

-- ───────────────────────── 2. Marque ─────────────────────────
create table if not exists concierge_brand (
  client_id uuid primary key references clients(id) on delete cascade,
  display_name text check (display_name is null or length(display_name) between 2 and 60),
  primary_color text not null default '#1d6fe0' check (primary_color ~ '^#[0-9a-f]{6}$'),
  accent_color text not null default '#0b1f4d' check (accent_color ~ '^#[0-9a-f]{6}$'),
  logo bytea, logo_type text check (logo_type in ('image/png', 'image/jpeg', 'image/webp')),
  updated_at timestamptz not null default now(),
  check (logo is null or (logo_type is not null and octet_length(logo) <= 300000))
);
alter table concierge_brand enable row level security;
revoke all on concierge_brand from anon;
drop policy if exists concierge_brand_owner on concierge_brand;
create policy concierge_brand_owner on concierge_brand for all to authenticated using (is_owner()) with check (is_owner());

create or replace function partner_profile(p_secret text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare cid uuid := partner_client(p_secret); k text; b concierge_brand; n text;
begin
  select kind into k from partner_access where client_id = cid;
  select * into b from concierge_brand where client_id = cid;
  select name into n from clients where id = cid;
  return jsonb_build_object('kind', k, 'name', n, 'display_name', coalesce(b.display_name, n),
    'primary', coalesce(b.primary_color, '#1d6fe0'), 'accent', coalesce(b.accent_color, '#0b1f4d'),
    'logo', case when b.logo is not null then 'data:' || b.logo_type || ';base64,' || replace(encode(b.logo, 'base64'), E'\n', '') end);
end $$;

create or replace function partner_set_brand(p_secret text, p jsonb) returns void language plpgsql security definer set search_path = public as $$
declare cid uuid := partner_client(p_secret); v_name text := nullif(left(trim(coalesce(p ->> 'display_name', '')), 60), ''); pc text := lower(coalesce(nullif(p ->> 'primary_color', ''), '#1d6fe0'));
        ac text := lower(coalesce(nullif(p ->> 'accent_color', ''), '#0b1f4d')); lt text := nullif(p ->> 'logo_type', ''); bytes bytea; rm boolean := coalesce((p ->> 'remove_logo')::boolean, false);
begin
  if (select kind from partner_access where client_id = cid) <> 'conciergerie' then raise exception 'ACCES_REFUSE: la marque est réservée aux conciergeries'; end if;
  if v_name is not null and length(v_name) < 2 then raise exception 'ARGUMENT: nom affiché trop court'; end if;
  if pc !~ '^#[0-9a-f]{6}$' or ac !~ '^#[0-9a-f]{6}$' then raise exception 'ARGUMENT: couleur invalide'; end if;
  if nullif(p ->> 'logo_b64', '') is not null then
    if lt is null or lt not in ('image/png', 'image/jpeg', 'image/webp') then raise exception 'ARGUMENT: logo en PNG, JPEG ou WebP'; end if;
    bytes := decode(p ->> 'logo_b64', 'base64');
    if octet_length(bytes) = 0 or octet_length(bytes) > 300000 then raise exception 'ARGUMENT: logo vide ou trop lourd (300 Ko au plus)'; end if;
  end if;
  insert into concierge_brand(client_id, display_name, primary_color, accent_color, logo, logo_type) values (cid, v_name, pc, ac, bytes, case when bytes is not null then lt end)
  on conflict (client_id) do update set display_name = excluded.display_name, primary_color = excluded.primary_color, accent_color = excluded.accent_color,
    logo = case when excluded.logo is not null then excluded.logo when rm then null else concierge_brand.logo end,
    logo_type = case when excluded.logo is not null then excluded.logo_type when rm then null else concierge_brand.logo_type end, updated_at = now();
end $$;

-- ───────────────────────── 3. Nettoyeurs ─────────────────────────
create table if not exists cleaner_client_blocks (
  cleaner_id uuid not null references cleaners(id) on delete cascade,
  client_id uuid not null references clients(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (cleaner_id, client_id)
);
alter table cleaner_client_blocks enable row level security;
revoke all on cleaner_client_blocks from anon, authenticated;
drop policy if exists cleaner_client_blocks_owner on cleaner_client_blocks;
create policy cleaner_client_blocks_owner on cleaner_client_blocks for select to authenticated using (is_owner());
grant select on cleaner_client_blocks to authenticated;

-- Éligible : version de 0050 + « pas bloqué par ce client ».
create or replace function dispatch_eligible(c cleaners, j cleaning_jobs) returns boolean language sql stable as $$
  select c.status = 'actif' and cleaner_covers(c, j)
     and not exists (select 1 from cleaner_client_blocks b where b.cleaner_id = c.id and b.client_id = j.client_id)
     and not exists (select 1 from cleaning_noshows n where n.job_id = j.id and n.cleaner_id = c.id)
     and not exists (
    select 1 from cleaning_jobs o where o.cleaner_id = c.id and o.id <> j.id and o.job_date = j.job_date and o.status in ('acceptee', 'a_verifier', 'a_reprendre') and o.window_start < j.window_end and j.window_start < o.window_end)
$$;
revoke all on function dispatch_eligible(cleaners, cleaning_jobs) from public, anon, authenticated;

-- Les nettoyeurs de ce client (déjà venus, favoris ou bloqués), avec leur état en direct. Prénom + initiale seulement : jamais téléphone, e-mail, SIRET, IBAN, adresse, rémunération.
create or replace function partner_cleaners(p_secret text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare cid uuid := partner_client(p_secret); today date := (now() at time zone 'Europe/Paris')::date;
begin
  return coalesce((select jsonb_agg(z.o order by z.prio, z.nm) from (
    select lower(c.full_name) nm,
      case when t.id is not null then 0 when c.online and c.status = 'actif' then 1 else 2 end prio,
      jsonb_build_object('id', c.id,
        'name', split_part(trim(c.full_name), ' ', 1) || coalesce(' ' || nullif(left(trim(substr(trim(c.full_name), length(split_part(trim(c.full_name), ' ', 1)) + 1)), 1), '') || '.', ''),
        'state', case when c.status <> 'actif' then 'suspendu'
                      when t.status in ('a_verifier', 'a_reprendre') then 'en_controle'
                      when t.arrived_at is not null then 'sur_place'
                      when t.trip_started_at is not null then 'en_route'
                      when t.id is not null then 'a_venir'
                      when c.online then 'en_ligne' else 'hors_ligne' end,
        'online', coalesce(c.online, false), 'last_seen_at', c.last_seen_at,
        'today', case when t.id is not null then jsonb_build_object('job', t.id, 'title', t.title, 'window_start', t.window_start, 'window_end', t.window_end, 'arrived_at', t.arrived_at, 'eta_at', case when t.arrived_at is null then t.eta_at end) end,
        'jobs_done', (select count(*) from cleaning_jobs j where j.client_id = cid and j.cleaner_id = c.id and j.status = 'validee'),
        'redo', (select count(*) from cleaning_jobs j where j.client_id = cid and j.cleaner_id = c.id and j.review_note is not null),
        'rating', (select round(avg(r.rating)::numeric, 1) from cleaning_reviews r join cleaning_jobs j on j.id = r.job_id where j.client_id = cid and j.cleaner_id = c.id),
        'ratings', (select count(*) from cleaning_reviews r join cleaning_jobs j on j.id = r.job_id where j.client_id = cid and j.cleaner_id = c.id),
        'upcoming', (select count(*) from cleaning_jobs j where j.client_id = cid and j.cleaner_id = c.id and j.job_date >= today and j.status = 'acceptee'),
        'next_date', (select min(j.job_date) from cleaning_jobs j where j.client_id = cid and j.cleaner_id = c.id and j.job_date >= today and j.status = 'acceptee'),
        'favorite', exists (select 1 from cleaner_favorites f where f.cleaner_id = c.id and f.client_id = cid),
        'blocked', exists (select 1 from cleaner_client_blocks b where b.cleaner_id = c.id and b.client_id = cid),
        'certified', c.certified_at is not null, 'identity_ok', c.identity_status = 'verifie') o
    from cleaners c
    left join lateral (select j.* from cleaning_jobs j where j.client_id = cid and j.cleaner_id = c.id and j.job_date = today and j.status in ('acceptee', 'a_verifier', 'a_reprendre') order by j.window_start limit 1) t on true
    where exists (select 1 from cleaning_jobs j where j.client_id = cid and j.cleaner_id = c.id and j.job_date >= today - 365)
       or exists (select 1 from cleaner_favorites f where f.cleaner_id = c.id and f.client_id = cid)
       or exists (select 1 from cleaner_client_blocks b where b.cleaner_id = c.id and b.client_id = cid)) z), '[]'::jsonb);
end $$;

-- Favori (reçoit les ménages en priorité) ou bloqué (ne reçoit plus ses ménages). Seulement pour un nettoyeur qui a déjà travaillé pour ce client.
create or replace function partner_set_cleaner_pref(p_secret text, p_cleaner uuid, p_kind text, p_on boolean) returns void language plpgsql security definer set search_path = public as $$
declare cid uuid := partner_client(p_secret);
begin
  if p_kind not in ('favorite', 'block') then raise exception 'ARGUMENT: choix inconnu'; end if;
  if not (exists (select 1 from cleaning_jobs j where j.client_id = cid and j.cleaner_id = p_cleaner)
          or exists (select 1 from cleaner_favorites f where f.cleaner_id = p_cleaner and f.client_id = cid)
          or exists (select 1 from cleaner_client_blocks b where b.cleaner_id = p_cleaner and b.client_id = cid)) then raise exception 'INTROUVABLE: ce nettoyeur n''a pas encore travaillé pour vous'; end if;
  if p_kind = 'favorite' then
    if coalesce(p_on, false) then
      insert into cleaner_favorites(cleaner_id, client_id) values (p_cleaner, cid) on conflict do nothing;
      delete from cleaner_client_blocks where cleaner_id = p_cleaner and client_id = cid;
    else delete from cleaner_favorites where cleaner_id = p_cleaner and client_id = cid; end if;
  else
    if coalesce(p_on, false) then
      insert into cleaner_client_blocks(cleaner_id, client_id) values (p_cleaner, cid) on conflict do nothing;
      delete from cleaner_favorites where cleaner_id = p_cleaner and client_id = cid;
    else delete from cleaner_client_blocks where cleaner_id = p_cleaner and client_id = cid; end if;
  end if;
end $$;

-- ───────────────────────── 4. Calendriers ─────────────────────────
create table if not exists concierge_calendars (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references concierge_listings(id) on delete cascade,
  platform text not null check (platform in ('airbnb', 'booking', 'abritel', 'autre')),
  ical_url text not null check (ical_url like 'https://%' and length(ical_url) <= 1000),
  last_sync_at timestamptz, last_sync_error text,
  created_at timestamptz not null default now(),
  unique (listing_id, ical_url)
);
create table if not exists concierge_blocks (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references concierge_listings(id) on delete cascade,
  start_date date not null, end_date date not null,
  reason text check (reason is null or length(reason) <= 80),
  created_at timestamptz not null default now(),
  check (end_date > start_date)
);
create index if not exists concierge_blocks_listing_idx on concierge_blocks (listing_id, end_date);
create table if not exists concierge_feed_links (
  token text primary key check (token ~ '^[0-9a-f]{64}$'),
  listing_id uuid not null references concierge_listings(id) on delete cascade,
  platform text not null check (platform in ('airbnb', 'booking', 'abritel', 'autre')),
  created_at timestamptz not null default now(),
  unique (listing_id, platform)
);
do $$ declare t text; begin
  foreach t in array array['concierge_calendars', 'concierge_blocks', 'concierge_feed_links'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon', t);
    execute format('drop policy if exists %I on %I', t || '_owner', t);
    execute format('create policy %I on %I for all to authenticated using (is_owner()) with check (is_owner())', t || '_owner', t);
  end loop;
end $$;

-- D'où vient un séjour : calendrier principal du logement, calendrier ajouté (UID préfixé « x<id>: »), ou API.
create or replace function concierge_stay_source(p_uid text, p_summary text, p_listing uuid) returns text language sql stable as $$
  select case
    when p_uid ~ '^x[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:' then coalesce((select c.platform from concierge_calendars c where c.id = substr(p_uid, 2, 36)::uuid), 'autre')
    when p_summary = 'API' then 'api'
    else coalesce((select l.platform from concierge_listings l where l.id = p_listing), 'autre') end
$$;
revoke all on function concierge_stay_source(text, text, uuid) from public, anon, authenticated;

create or replace function partner_calendars(p_secret text, p_listing uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare today date := (now() at time zone 'Europe/Paris')::date;
begin
  perform partner_listing(p_secret, p_listing);
  return jsonb_build_object(
    'primary', (select jsonb_build_object('platform', l.platform, 'has_ical', l.ical_url is not null, 'host', substring(l.ical_url from '^https://([^/]+)'), 'last_sync_at', l.last_sync_at, 'last_sync_error', l.last_sync_error) from concierge_listings l where l.id = p_listing),
    'extras', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'platform', c.platform, 'host', substring(c.ical_url from '^https://([^/]+)'), 'last_sync_at', c.last_sync_at, 'last_sync_error', c.last_sync_error) order by c.created_at) from concierge_calendars c where c.listing_id = p_listing), '[]'::jsonb),
    'blocks', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'start', b.start_date, 'end', b.end_date, 'reason', b.reason) order by b.start_date) from concierge_blocks b where b.listing_id = p_listing and b.end_date >= today), '[]'::jsonb),
    'feeds', coalesce((select jsonb_agg(jsonb_build_object('platform', f.platform, 'token', f.token)) from concierge_feed_links f where f.listing_id = p_listing), '[]'::jsonb));
end $$;

create or replace function partner_add_calendar(p_secret text, p_listing uuid, p_platform text, p_url text) returns uuid language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  perform partner_listing(p_secret, p_listing);
  if p_platform not in ('airbnb', 'booking', 'abritel', 'autre') then raise exception 'ARGUMENT: plateforme inconnue'; end if;
  if coalesce(p_url, '') !~ '^https://' or length(p_url) > 1000 then raise exception 'ARGUMENT: lien de calendrier invalide'; end if;
  if (select count(*) from concierge_calendars where listing_id = p_listing) >= 4 then raise exception 'ARGUMENT: 4 calendriers supplémentaires au plus par logement'; end if;
  if exists (select 1 from concierge_calendars where listing_id = p_listing and ical_url = p_url) or exists (select 1 from concierge_listings where id = p_listing and ical_url = p_url) then raise exception 'ARGUMENT: ce calendrier est déjà relié'; end if;
  insert into concierge_calendars(listing_id, platform, ical_url) values (p_listing, p_platform, p_url) returning id into cid;
  return cid;
end $$;

-- Retirer un calendrier : ses réservations à venir sont annulées (le ménage correspondant s'annule au passage suivant).
create or replace function partner_remove_calendar(p_secret text, p_calendar uuid) returns void language plpgsql security definer set search_path = public as $$
declare cid uuid := partner_client(p_secret); lid uuid; today date := (now() at time zone 'Europe/Paris')::date;
begin
  select c.listing_id into lid from concierge_calendars c join concierge_listings l on l.id = c.listing_id where c.id = p_calendar and l.client_id = cid;
  if lid is null then raise exception 'INTROUVABLE: ce calendrier n''est pas le vôtre'; end if;
  update concierge_stays set cancelled = true, updated_at = now() where listing_id = lid and starts_with(uid, 'x' || p_calendar::text || ':') and check_out >= today;
  delete from concierge_calendars where id = p_calendar;
end $$;

-- Blocage manuel de dates (propriétaire sur place, travaux…) : exporté vers les plateformes, jamais avec le motif.
create or replace function partner_add_block(p_secret text, p_listing uuid, p_start date, p_end date, p_reason text) returns jsonb language plpgsql security definer set search_path = public as $$
declare today date := (now() at time zone 'Europe/Paris')::date; bid uuid; n int;
begin
  perform partner_listing(p_secret, p_listing);
  if p_start is null or p_end is null or p_end <= p_start or p_start < today - 1 or p_end > today + 730 then raise exception 'ARGUMENT: dates invalides (la fin doit suivre le début, dans les 2 ans)'; end if;
  if (select count(*) from concierge_blocks where listing_id = p_listing and end_date >= today) >= 200 then raise exception 'ARGUMENT: 200 blocages au plus par logement'; end if;
  insert into concierge_blocks(listing_id, start_date, end_date, reason) values (p_listing, p_start, p_end, left(nullif(trim(coalesce(p_reason, '')), ''), 80)) returning id into bid;
  select count(*) into n from concierge_stays s where s.listing_id = p_listing and not s.cancelled and s.check_in < p_end and p_start < s.check_out;
  return jsonb_build_object('id', bid, 'overlaps_stays', n);
end $$;

create or replace function partner_remove_block(p_secret text, p_block uuid) returns void language plpgsql security definer set search_path = public as $$
declare cid uuid := partner_client(p_secret);
begin
  delete from concierge_blocks b using concierge_listings l where b.id = p_block and l.id = b.listing_id and l.client_id = cid;
  if not found then raise exception 'INTROUVABLE: ce blocage n''est pas le vôtre'; end if;
end $$;

-- Lien d'export d'un logement vers une plateforme : contient les réservations des AUTRES sources et les blocages manuels (la plateforme ne se recopie pas elle-même).
create or replace function partner_feed_link(p_secret text, p_listing uuid, p_platform text, p_regenerate boolean default false) returns text language plpgsql security definer set search_path = public as $$
declare t text;
begin
  perform partner_listing(p_secret, p_listing);
  if p_platform not in ('airbnb', 'booking', 'abritel', 'autre') then raise exception 'ARGUMENT: plateforme inconnue'; end if;
  select token into t from concierge_feed_links where listing_id = p_listing and platform = p_platform;
  if t is null or coalesce(p_regenerate, false) then
    t := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
    insert into concierge_feed_links(token, listing_id, platform) values (t, p_listing, p_platform)
    on conflict (listing_id, platform) do update set token = excluded.token, created_at = now();
  end if;
  return t;
end $$;

-- Lecture publique du lien d'export (le lien est le secret). Dates seulement : aucun nom, montant ni motif.
create or replace function concierge_feed_events(p_token text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare f concierge_feed_links; today date := (now() at time zone 'Europe/Paris')::date;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then raise exception 'ACCES_REFUSE: lien invalide'; end if;
  select * into f from concierge_feed_links where token = p_token;
  if not found then raise exception 'ACCES_REFUSE: lien invalide ou remplacé'; end if;
  return jsonb_build_object('events', coalesce((select jsonb_agg(jsonb_build_object('uid', e.uid, 'start', e.s, 'end', e.e) order by e.s) from (
      select 'stay-' || st.id::text uid, st.check_in s, st.check_out e from concierge_stays st
        where st.listing_id = f.listing_id and not st.cancelled and st.check_out > st.check_in and st.check_out >= today - 1
          and (f.platform = 'autre' or concierge_stay_source(st.uid, st.summary, st.listing_id) <> f.platform)
      union all
      select 'block-' || b.id::text, b.start_date, b.end_date from concierge_blocks b where b.listing_id = f.listing_id and b.end_date >= today - 1) e), '[]'::jsonb));
end $$;

-- Doubles réservations : deux séjours de sources différentes qui se chevauchent (dates identiques = simple écho d'une plateforme, ignoré).
create or replace function partner_conflicts(p_secret text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare cid uuid := partner_client(p_secret); today date := (now() at time zone 'Europe/Paris')::date;
begin
  return coalesce((select jsonb_agg(x.o) from (
    select jsonb_build_object('listing_id', l.id, 'listing', l.name, 'a_start', a.check_in, 'a_end', a.check_out, 'a_source', concierge_stay_source(a.uid, a.summary, a.listing_id),
                              'b_start', b.check_in, 'b_end', b.check_out, 'b_source', concierge_stay_source(b.uid, b.summary, b.listing_id)) o
    from concierge_stays a join concierge_stays b on b.listing_id = a.listing_id and a.id < b.id and a.check_in < b.check_out and b.check_in < a.check_out
    join concierge_listings l on l.id = a.listing_id
    where l.client_id = cid and not a.cancelled and not b.cancelled and a.check_out >= today and b.check_out >= today
      and not (a.check_in = b.check_in and a.check_out = b.check_out)
      and concierge_stay_source(a.uid, a.summary, a.listing_id) <> concierge_stay_source(b.uid, b.summary, b.listing_id)
    order by a.check_in limit 20) x), '[]'::jsonb);
end $$;

do $$ declare f text; begin
  foreach f in array array['automation_partner_register(text,jsonb,text)', 'partner_profile(text)', 'partner_set_brand(text,jsonb)', 'partner_cleaners(text)', 'partner_set_cleaner_pref(text,uuid,text,boolean)',
                           'partner_calendars(text,uuid)', 'partner_add_calendar(text,uuid,text,text)', 'partner_remove_calendar(text,uuid)', 'partner_add_block(text,uuid,date,date,text)', 'partner_remove_block(text,uuid)',
                           'partner_feed_link(text,uuid,text,boolean)', 'concierge_feed_events(text)', 'partner_conflicts(text)'] loop
    execute format('revoke all on function %s from public', f);
    execute format('grant execute on function %s to anon, authenticated', f);
  end loop;
end $$;
