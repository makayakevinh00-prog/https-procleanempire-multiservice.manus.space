-- 0106 — Équipe propre des conciergeries (07/12/2026) : elles ajoutent leurs nettoyeurs (indépendants ou entreprises) et les paient elles-mêmes.
-- NON APPLIQUÉE : à lancer après le go de Kevinh ET la réponse d'Apple (elle modifie la distribution des ménages et l'acceptation d'un ménage).
-- Un logement « équipe propre » : ses ménages ne vont qu'à l'équipe de la conciergerie ; ProClean ne les facture pas et ne les paie pas (montants à 0).
-- Un nettoyeur d'équipe ne voit jamais les ménages du réseau ProClean.

alter table cleaners add column if not exists private_client_id uuid references clients(id) on delete set null;
alter table concierge_listings add column if not exists own_team boolean not null default false;
alter table concierge_listings add column if not exists network_price_ht numeric(12, 2);

create table if not exists concierge_team_settings (
  client_id uuid primary key references clients(id) on delete cascade,
  require_identity boolean not null default true,
  require_training boolean not null default false,
  updated_at timestamptz not null default now()
);
create table if not exists concierge_team (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  cleaner_id uuid references cleaners(id) on delete set null,
  kind text not null check (kind in ('independant', 'entreprise')),
  name text not null check (length(trim(name)) >= 2),
  email text not null, phone text,
  siret text not null check (siret ~ '^\d{14}$'), siret_verified boolean not null default false,
  status text not null default 'invite' check (status in ('invite', 'actif', 'suspendu')),
  created_at timestamptz not null default now()
);
create unique index if not exists concierge_team_email_uq on concierge_team (client_id, lower(email));
-- Pièces reçues : seulement leur nature et leur date d'expiration (aucun document n'est conservé chez nous).
create table if not exists concierge_team_docs (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references concierge_team(id) on delete cascade,
  kind text not null check (kind in ('urssaf', 'rc', 'kbis', 'autre')),
  label text check (label is null or length(label) <= 80),
  expires_on date,
  created_at timestamptz not null default now()
);
do $$ declare t text; begin
  foreach t in array array['concierge_team_settings', 'concierge_team', 'concierge_team_docs'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon', t);
    execute format('drop policy if exists %I on %I', t || '_owner', t);
    execute format('create policy %I on %I for all to authenticated using (is_owner()) with check (is_owner())', t || '_owner', t);
  end loop;
end $$;

-- Ménage d'un logement « équipe propre » : aucun montant côté ProClean (ni facturé au client, ni payé au nettoyeur).
create or replace function trg_own_team_amounts() returns trigger language plpgsql as $$
begin
  if new.listing_id is not null and exists (select 1 from concierge_listings l where l.id = new.listing_id and l.own_team) then
    new.price_ht := 0; new.cleaner_amount := 0; new.platform_amount := 0; new.logistics_amount := 0;
  end if;
  return new;
end $$;
drop trigger if exists cleaning_jobs_zz_own_team on cleaning_jobs;
create trigger cleaning_jobs_zz_own_team before insert or update on cleaning_jobs for each row execute function trg_own_team_amounts();

-- Éligible : version de 0104 + « équipe propre » (un nettoyeur d'équipe ne fait que les logements de sa conciergerie ; le réseau ProClean ne voit pas ces logements).
create or replace function dispatch_eligible(c cleaners, j cleaning_jobs) returns boolean language sql stable as $$
  select c.status = 'actif' and cleaner_covers(c, j)
     and case when exists (select 1 from concierge_listings l where l.id = j.listing_id and l.own_team) then c.private_client_id is not null and c.private_client_id = j.client_id
              else c.private_client_id is null end
     and not exists (select 1 from cleaner_client_blocks b where b.cleaner_id = c.id and b.client_id = j.client_id)
     and not exists (select 1 from cleaning_noshows n where n.job_id = j.id and n.cleaner_id = c.id)
     and not exists (
    select 1 from cleaning_jobs o where o.cleaner_id = c.id and o.id <> j.id and o.job_date = j.job_date and o.status in ('acceptee', 'a_verifier', 'a_reprendre') and o.window_start < j.window_end and j.window_start < o.window_end)
$$;
revoke all on function dispatch_eligible(cleaners, cleaning_jobs) from public, anon, authenticated;

-- Acceptation : version de 0086 ; un nettoyeur d'équipe suit les exigences de SA conciergerie (identité et formation), et la règle « Paris » du réseau ne le concerne pas.
create or replace function cleaner_accept_job(p_token text, p_job uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare c cleaners; j cleaning_jobs; today date := (now() at time zone 'Europe/Paris')::date; fav boolean; ts concierge_team_settings;
begin
  c := cleaner_by_token(p_token);
  if c.private_client_id is not null then select * into ts from concierge_team_settings where client_id = c.private_client_id; end if;
  if c.identity_status not in ('verifie', 'non_requis') then raise exception 'IDENTITE: vérifiez d''abord votre identité (pièce d''identité et selfie, 2 minutes) pour accepter des ménages'; end if;
  if c.certified_at is null and not (c.private_client_id is not null and not coalesce(ts.require_training, false)) then raise exception 'FORMATION: terminez d''abord la formation ProClean (révision puis tests) pour accepter des ménages'; end if;
  select * into j from cleaning_jobs where id = p_job for update;
  if not found or j.status <> 'ouverte' then raise exception 'INDISPONIBLE: ce ménage vient d''être pris ou n''est plus disponible'; end if;
  if j.postal_code like '75%' and c.private_client_id is null and coalesce(c.training_score, 0) < training_paris_min() then raise exception 'INDISPONIBLE: les ménages à Paris sont réservés aux nettoyeurs ayant au moins % % à la formation', training_paris_min(), '%'; end if;
  if j.job_date < today then raise exception 'INDISPONIBLE: cette date est passée'; end if;
  if not cleaner_covers(c, j) then raise exception 'INDISPONIBLE: ce ménage est hors de votre zone'; end if;
  if not dispatch_eligible(c, j) then raise exception 'INDISPONIBLE: vous avez déjà un ménage sur ce créneau'; end if;
  if not dispatch_visible(c, j) then raise exception 'INDISPONIBLE: ce ménage est d''abord proposé à d''autres nettoyeurs, mieux placés'; end if;
  select exists (select 1 from cleaner_favorites f where f.cleaner_id = c.id and f.client_id = j.client_id) into fav;
  if j.priority_until is not null and j.priority_until > now() and not fav then raise exception 'INDISPONIBLE: ce ménage est d''abord proposé aux favoris du propriétaire'; end if;
  update cleaning_jobs set status = 'acceptee', cleaner_id = c.id, accepted_at = now() where id = j.id;
  if j.intervention_id is not null then update interventions set assignee = c.full_name where id = j.intervention_id; end if;
  return jsonb_build_object('ok', true, 'title', j.title, 'date', j.job_date, 'city', j.city, 'name', c.full_name, 'amount', j.cleaner_amount);
end $$;
grant execute on function cleaner_accept_job(text, uuid) to anon, authenticated;

-- Équipe : liste, état de vérification et pièces.
create or replace function partner_team(p_secret text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare cid uuid := partner_client(p_secret); today date := (now() at time zone 'Europe/Paris')::date;
begin
  return jsonb_build_object(
    'settings', coalesce((select jsonb_build_object('require_identity', s.require_identity, 'require_training', s.require_training) from concierge_team_settings s where s.client_id = cid), jsonb_build_object('require_identity', true, 'require_training', false)),
    'listings', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name, 'own_team', l.own_team) order by l.name) from concierge_listings l where l.client_id = cid), '[]'::jsonb),
    'members', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'kind', t.kind, 'name', t.name, 'email', t.email, 'phone', t.phone, 'siret', t.siret, 'siret_verified', t.siret_verified, 'status', t.status,
        'identity', c.identity_status, 'trained', c.certified_at is not null, 'online', coalesce(c.online, false), 'last_seen_at', c.last_seen_at,
        'jobs_done', (select count(*) from cleaning_jobs j where j.cleaner_id = c.id and j.client_id = cid and j.status = 'validee'),
        'docs', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'kind', d.kind, 'label', d.label, 'expires_on', d.expires_on, 'expired', d.expires_on is not null and d.expires_on < today, 'soon', d.expires_on is not null and d.expires_on >= today and d.expires_on < today + 30) order by d.kind) from concierge_team_docs d where d.team_id = t.id), '[]'::jsonb)) order by t.created_at)
      from concierge_team t left join cleaners c on c.id = t.cleaner_id where t.client_id = cid), '[]'::jsonb));
end $$;

-- Ajouter un membre : SIRET déjà contrôlé par le serveur dans l'annuaire officiel. Le nettoyeur est créé « privé » (il ne verra que les ménages de cette conciergerie).
create or replace function partner_team_add(p_secret text, p jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare cid uuid := partner_client(p_secret); v_kind text := coalesce(p ->> 'kind', ''); v_name text := left(trim(coalesce(p ->> 'name', '')), 120); v_email text := lower(trim(coalesce(p ->> 'email', '')));
        v_siret text := regexp_replace(coalesce(p ->> 'siret', ''), '\s', '', 'g'); s concierge_team_settings; depts text[]; cid_cleaner uuid; tid uuid;
begin
  if (select kind from partner_access where client_id = cid) <> 'conciergerie' then raise exception 'ACCES_REFUSE: réservé aux conciergeries'; end if;
  if v_kind not in ('independant', 'entreprise') then raise exception 'ARGUMENT: choisissez indépendant ou entreprise'; end if;
  if length(v_name) < 2 or v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'ARGUMENT: nom et e-mail valides obligatoires'; end if;
  if v_siret !~ '^\d{14}$' then raise exception 'ARGUMENT: SIRET à 14 chiffres obligatoire'; end if;
  if (select count(*) from concierge_team where client_id = cid) >= 50 then raise exception 'ARGUMENT: 50 membres au plus'; end if;
  if exists (select 1 from concierge_team where client_id = cid and lower(email) = v_email) then raise exception 'ARGUMENT: ce membre est déjà dans votre équipe'; end if;
  if exists (select 1 from cleaners where lower(email) = v_email) then raise exception 'ARGUMENT: cette adresse e-mail est déjà utilisée par un nettoyeur : utilisez une autre adresse'; end if;
  insert into concierge_team_settings(client_id) values (cid) on conflict do nothing;
  select * into s from concierge_team_settings where client_id = cid;
  select coalesce(array_agg(distinct d), '{}') into depts from (
    select left(x.postal_code, case when left(x.postal_code, 2) in ('97', '98') then 3 else 2 end) d from sites x join concierge_listings l on l.site_id = x.id where l.client_id = cid and x.postal_code ~ '^\d{5}$'
    union select left(c.postal_code, case when left(c.postal_code, 2) in ('97', '98') then 3 else 2 end) from clients c where c.id = cid and c.postal_code ~ '^\d{5}$') q;
  insert into cleaners(full_name, email, phone, siret, statut_pro, departments, status, approved_at, private_client_id, identity_status)
  values (v_name, v_email, left(nullif(trim(coalesce(p ->> 'phone', '')), ''), 40), v_siret, case when v_kind = 'entreprise' then 'entreprise' else 'auto_entrepreneur' end, depts, 'actif', now(), cid,
          case when s.require_identity then 'a_verifier' else 'non_requis' end)
  returning id into cid_cleaner;
  insert into concierge_team(client_id, cleaner_id, kind, name, email, phone, siret, siret_verified, status)
  values (cid, cid_cleaner, v_kind, v_name, v_email, left(nullif(trim(coalesce(p ->> 'phone', '')), ''), 40), v_siret, coalesce((p ->> 'siret_verified')::boolean, false), 'actif') returning id into tid;
  return jsonb_build_object('id', tid);
end $$;

create or replace function partner_team_status(p_secret text, p_member uuid, p_active boolean) returns void language plpgsql security definer set search_path = public as $$
declare cid uuid := partner_client(p_secret); t concierge_team;
begin
  select * into t from concierge_team where id = p_member and client_id = cid;
  if not found then raise exception 'INTROUVABLE: ce membre n''est pas dans votre équipe'; end if;
  update concierge_team set status = case when coalesce(p_active, false) then 'actif' else 'suspendu' end where id = t.id;
  update cleaners set status = case when coalesce(p_active, false) then 'actif' else 'suspendu' end where id = t.cleaner_id and private_client_id = cid;
end $$;

create or replace function partner_team_settings(p_secret text, p jsonb) returns void language plpgsql security definer set search_path = public as $$
declare cid uuid := partner_client(p_secret); ri boolean := coalesce((p ->> 'require_identity')::boolean, true); rt boolean := coalesce((p ->> 'require_training')::boolean, false);
begin
  insert into concierge_team_settings(client_id, require_identity, require_training) values (cid, ri, rt)
  on conflict (client_id) do update set require_identity = excluded.require_identity, require_training = excluded.require_training, updated_at = now();
  if ri then update cleaners set identity_status = 'a_verifier' where private_client_id = cid and identity_status = 'non_requis';
  else update cleaners set identity_status = 'non_requis' where private_client_id = cid and identity_status in ('a_verifier', 'echec'); end if;
end $$;

-- Logement « équipe propre » : ses ménages ne vont qu'à l'équipe ; ProClean ne les facture pas (le tarif réseau est mis de côté et restitué si on revient au réseau).
create or replace function partner_team_listing(p_secret text, p_listing uuid, p_on boolean) returns void language plpgsql security definer set search_path = public as $$
declare cid uuid := partner_listing(p_secret, p_listing);
begin
  if coalesce(p_on, false) then
    if not exists (select 1 from concierge_team where client_id = cid and status = 'actif') then raise exception 'ARGUMENT: ajoutez d''abord un membre à votre équipe'; end if;
    update concierge_listings set network_price_ht = case when own_team then network_price_ht else cleaning_price_ht end, cleaning_price_ht = 0, own_team = true, updated_at = now() where id = p_listing;
  else
    update concierge_listings set cleaning_price_ht = case when own_team then network_price_ht else cleaning_price_ht end, network_price_ht = null, own_team = false, updated_at = now() where id = p_listing;
  end if;
end $$;

create or replace function partner_team_doc_add(p_secret text, p_member uuid, p_kind text, p_label text, p_expires date) returns void language plpgsql security definer set search_path = public as $$
declare cid uuid := partner_client(p_secret);
begin
  if not exists (select 1 from concierge_team where id = p_member and client_id = cid) then raise exception 'INTROUVABLE: ce membre n''est pas dans votre équipe'; end if;
  if p_kind not in ('urssaf', 'rc', 'kbis', 'autre') then raise exception 'ARGUMENT: type de pièce inconnu'; end if;
  if (select count(*) from concierge_team_docs where team_id = p_member) >= 20 then raise exception 'ARGUMENT: 20 pièces au plus par membre'; end if;
  insert into concierge_team_docs(team_id, kind, label, expires_on) values (p_member, p_kind, left(nullif(trim(coalesce(p_label, '')), ''), 80), p_expires);
end $$;

create or replace function partner_team_doc_remove(p_secret text, p_doc uuid) returns void language plpgsql security definer set search_path = public as $$
declare cid uuid := partner_client(p_secret);
begin
  delete from concierge_team_docs d using concierge_team t where d.id = p_doc and t.id = d.team_id and t.client_id = cid;
  if not found then raise exception 'INTROUVABLE: cette pièce n''est pas la vôtre'; end if;
end $$;

do $$ declare f text; begin
  foreach f in array array['partner_team(text)', 'partner_team_add(text,jsonb)', 'partner_team_status(text,uuid,boolean)', 'partner_team_settings(text,jsonb)', 'partner_team_listing(text,uuid,boolean)',
                           'partner_team_doc_add(text,uuid,text,text,date)', 'partner_team_doc_remove(text,uuid)'] loop
    execute format('revoke all on function %s from public', f);
    execute format('grant execute on function %s to anon, authenticated', f);
  end loop;
end $$;
