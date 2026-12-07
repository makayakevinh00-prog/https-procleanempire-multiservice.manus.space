-- 0107 — Propriétaires invités par une conciergerie (07/12/2026) : espace en lecture seule, à la marque de la conciergerie.
-- NON APPLIQUÉE : à lancer après le go de Kevinh. Aucune donnée existante modifiée ; partner_profile est remplacée (même résultat pour les comptes actuels).
-- Le propriétaire voit ses logements, ses ménages (statut, contrôle IA, nettoyeur par son prénom), le suivi en direct et son calendrier. Jamais : prix de la conciergerie, équipe, coordonnées des nettoyeurs.

alter table partner_access add column if not exists managed_by uuid references clients(id) on delete cascade;
create table if not exists concierge_owner_listings (
  owner_client_id uuid not null references clients(id) on delete cascade,
  listing_id uuid not null references concierge_listings(id) on delete cascade,
  primary key (owner_client_id, listing_id)
);
alter table concierge_owner_listings enable row level security;
revoke all on concierge_owner_listings from anon;
drop policy if exists concierge_owner_listings_owner on concierge_owner_listings;
create policy concierge_owner_listings_owner on concierge_owner_listings for all to authenticated using (is_owner()) with check (is_owner());

create or replace function partner_conciergerie(p_secret text) returns uuid language plpgsql stable security definer set search_path = public as $$
declare cid uuid := partner_client(p_secret);
begin
  if (select kind from partner_access where client_id = cid) <> 'conciergerie' then raise exception 'ACCES_REFUSE: réservé aux conciergeries'; end if;
  return cid;
end $$;
revoke all on function partner_conciergerie(text) from public, anon, authenticated;

-- Profil : un propriétaire invité hérite de la marque de sa conciergerie.
create or replace function partner_profile(p_secret text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare cid uuid := partner_client(p_secret); a partner_access; b concierge_brand; bc uuid; n text; bn text;
begin
  select * into a from partner_access where client_id = cid;
  bc := coalesce(a.managed_by, cid);
  select * into b from concierge_brand where client_id = bc;
  select name into n from clients where id = cid;
  select name into bn from clients where id = bc;
  return jsonb_build_object('kind', a.kind, 'managed', a.managed_by is not null, 'name', n, 'display_name', coalesce(b.display_name, bn),
    'primary', coalesce(b.primary_color, '#1d6fe0'), 'accent', coalesce(b.accent_color, '#0b1f4d'),
    'logo', case when b.logo is not null then 'data:' || b.logo_type || ';base64,' || replace(encode(b.logo, 'base64'), E'\n', '') end);
end $$;

create or replace function partner_owners(p_secret text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare cid uuid := partner_conciergerie(p_secret);
begin
  return jsonb_build_object(
    'listings', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name) order by l.name) from concierge_listings l where l.client_id = cid), '[]'::jsonb),
    'owners', coalesce((select jsonb_agg(jsonb_build_object('id', a.client_id, 'name', c.name, 'email', c.email, 'active', a.active, 'link_at', a.token_set_at,
        'listings', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name) order by l.name) from concierge_owner_listings ol join concierge_listings l on l.id = ol.listing_id where ol.owner_client_id = a.client_id), '[]'::jsonb)) order by c.name)
      from partner_access a join clients c on c.id = a.client_id where a.managed_by = cid), '[]'::jsonb));
end $$;

create or replace function partner_owner_invite(p_secret text, p jsonb, p_token_hash text) returns jsonb language plpgsql security definer set search_path = public as $$
declare cid uuid := partner_conciergerie(p_secret); v_name text := left(trim(coalesce(p ->> 'name', '')), 120); v_email text := lower(trim(coalesce(p ->> 'email', ''))); ids uuid[]; oid uuid; cname text;
begin
  if length(v_name) < 2 or v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'ARGUMENT: nom et e-mail valides obligatoires'; end if;
  if coalesce(p_token_hash, '') !~ '^[0-9a-f]{64}$' then raise exception 'ARGUMENT: jeton invalide'; end if;
  select coalesce(array_agg(x::uuid), '{}') into ids from jsonb_array_elements_text(coalesce(p -> 'listings', '[]'::jsonb)) x;
  if cardinality(ids) = 0 then raise exception 'ARGUMENT: choisissez au moins un logement'; end if;
  if (select count(*) from concierge_listings where client_id = cid and id = any(ids)) <> cardinality(ids) then raise exception 'INTROUVABLE: un logement n''est pas le vôtre'; end if;
  if (select count(*) from partner_access where managed_by = cid) >= 200 then raise exception 'ARGUMENT: 200 propriétaires au plus'; end if;
  if exists (select 1 from clients where lower(email) = v_email) then raise exception 'ARGUMENT: cette adresse e-mail a déjà un espace : utilisez une autre adresse'; end if;
  select name into cname from clients where id = cid;
  if exists (select 1 from clients where lower(name) = lower(v_name)) then v_name := left(v_name || ' (' || cname || ')', 120); end if;
  insert into clients(name, kind, status, pipeline, email, source, notes) values (v_name, 'particulier', 'actif', 'client_actif', left(v_email, 200), 'invitation_proprietaire', 'Propriétaire invité par ' || cname || '.') returning id into oid;
  insert into partner_access(client_id, kind, managed_by, token_hash, token_set_at) values (oid, 'proprietaire', cid, p_token_hash, now());
  insert into concierge_owner_listings(owner_client_id, listing_id) select oid, unnest(ids);
  return jsonb_build_object('id', oid, 'name', v_name);
end $$;

create or replace function partner_owner_set_listings(p_secret text, p_owner uuid, p_listings uuid[]) returns void language plpgsql security definer set search_path = public as $$
declare cid uuid := partner_conciergerie(p_secret);
begin
  if not exists (select 1 from partner_access where client_id = p_owner and managed_by = cid) then raise exception 'INTROUVABLE: ce propriétaire n''est pas le vôtre'; end if;
  if coalesce(cardinality(p_listings), 0) = 0 then raise exception 'ARGUMENT: choisissez au moins un logement'; end if;
  if (select count(*) from concierge_listings where client_id = cid and id = any(p_listings)) <> cardinality(p_listings) then raise exception 'INTROUVABLE: un logement n''est pas le vôtre'; end if;
  delete from concierge_owner_listings where owner_client_id = p_owner;
  insert into concierge_owner_listings(owner_client_id, listing_id) select p_owner, unnest(p_listings);
end $$;

create or replace function partner_owner_active(p_secret text, p_owner uuid, p_active boolean) returns void language plpgsql security definer set search_path = public as $$
declare cid uuid := partner_conciergerie(p_secret);
begin
  update partner_access set active = coalesce(p_active, false) where client_id = p_owner and managed_by = cid;
  if not found then raise exception 'INTROUVABLE: ce propriétaire n''est pas le vôtre'; end if;
end $$;

-- Nouveau lien (l'ancien cesse de fonctionner).
create or replace function partner_owner_new_link(p_secret text, p_owner uuid, p_token_hash text) returns void language plpgsql security definer set search_path = public as $$
declare cid uuid := partner_conciergerie(p_secret);
begin
  if coalesce(p_token_hash, '') !~ '^[0-9a-f]{64}$' then raise exception 'ARGUMENT: jeton invalide'; end if;
  update partner_access set token_hash = p_token_hash, token_set_at = now(), active = true where client_id = p_owner and managed_by = cid;
  if not found then raise exception 'INTROUVABLE: ce propriétaire n''est pas le vôtre'; end if;
end $$;

-- Vue du propriétaire invité (lecture seule) : ses logements uniquement.
create or replace function partner_owner_view(p_secret text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare oid uuid := partner_client(p_secret); today date := (now() at time zone 'Europe/Paris')::date; m0 date := date_trunc('month', (now() at time zone 'Europe/Paris'))::date;
begin
  if not exists (select 1 from partner_access where client_id = oid and managed_by is not null) then raise exception 'ACCES_REFUSE: espace propriétaire invité uniquement'; end if;
  return jsonb_build_object('today', today,
    'listings', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name, 'city', s.city) order by l.name) from concierge_owner_listings ol join concierge_listings l on l.id = ol.listing_id left join sites s on s.id = l.site_id where ol.owner_client_id = oid), '[]'::jsonb),
    'stays', coalesce((select jsonb_agg(jsonb_build_object('l', st.listing_id, 'in', st.check_in, 'out', st.check_out) order by st.check_in)
        from concierge_stays st join concierge_owner_listings ol on ol.listing_id = st.listing_id and ol.owner_client_id = oid where not st.cancelled and st.check_out >= today - 1 and st.check_in <= today + 60), '[]'::jsonb),
    'jobs', coalesce((select jsonb_agg(jsonb_build_object('id', j.id, 'l', j.listing_id, 'listing', l.name, 'date', j.job_date, 'status', j.status, 'cleaner', (select split_part(c.full_name, ' ', 1) from cleaners c where c.id = j.cleaner_id),
          'arrived', j.arrived_at is not null, 'ai_status', j.ai_status, 'summary', j.ai_report ->> 'summary') order by j.job_date desc)
        from cleaning_jobs j join concierge_owner_listings ol on ol.listing_id = j.listing_id and ol.owner_client_id = oid join concierge_listings l on l.id = j.listing_id
        where j.status <> 'annulee' and j.job_date between today - 45 and today + 30), '[]'::jsonb),
    'kpi', jsonb_build_object(
      'done_month', (select count(*) from cleaning_jobs j join concierge_owner_listings ol on ol.listing_id = j.listing_id and ol.owner_client_id = oid where j.status = 'validee' and j.job_date >= m0),
      'redo_month', (select count(*) from cleaning_jobs j join concierge_owner_listings ol on ol.listing_id = j.listing_id and ol.owner_client_id = oid where j.job_date >= m0 and j.review_note is not null)));
end $$;

create or replace function partner_owner_live(p_secret text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare oid uuid := partner_client(p_secret); today date := (now() at time zone 'Europe/Paris')::date;
begin
  if not exists (select 1 from partner_access where client_id = oid and managed_by is not null) then raise exception 'ACCES_REFUSE: espace propriétaire invité uniquement'; end if;
  return coalesce((select jsonb_agg(job_live(j) order by j.window_start) from cleaning_jobs j join concierge_owner_listings ol on ol.listing_id = j.listing_id and ol.owner_client_id = oid
    where j.job_date = today and j.cleaner_id is not null and j.status in ('acceptee', 'a_verifier', 'a_reprendre')), '[]'::jsonb);
end $$;

do $$ declare f text; begin
  foreach f in array array['partner_profile(text)', 'partner_owners(text)', 'partner_owner_invite(text,jsonb,text)', 'partner_owner_set_listings(text,uuid,uuid[])', 'partner_owner_active(text,uuid,boolean)',
                           'partner_owner_new_link(text,uuid,text)', 'partner_owner_view(text)', 'partner_owner_live(text)'] loop
    execute format('revoke all on function %s from public', f);
    execute format('grant execute on function %s to anon, authenticated', f);
  end loop;
end $$;
