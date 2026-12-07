-- 0108 — Partenaire de linge de la conciergerie (07/12/2026) : blanchisserie, pressing ou laverie, et planning « quand déposer, quand récupérer ».
-- NON APPLIQUÉE : à lancer après le go de Kevinh. Uniquement des ajouts.
create table if not exists concierge_laundry (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  name text not null check (length(trim(name)) >= 2),
  kind text not null default 'blanchisserie' check (kind in ('blanchisserie', 'pressing', 'laverie', 'autre')),
  address text, postal_code text, city text, phone text, email text, hours text, notes text,
  turnaround_days int not null default 2 check (turnaround_days between 0 and 14),
  created_at timestamptz not null default now()
);
alter table concierge_laundry enable row level security;
revoke all on concierge_laundry from anon;
drop policy if exists concierge_laundry_owner on concierge_laundry;
create policy concierge_laundry_owner on concierge_laundry for all to authenticated using (is_owner()) with check (is_owner());
alter table concierge_listings add column if not exists laundry_id uuid references concierge_laundry(id) on delete set null;

create or replace function partner_laundry(p_secret text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare cid uuid := partner_client(p_secret);
begin
  return jsonb_build_object(
    'partners', coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'name', w.name, 'kind', w.kind, 'address', w.address, 'postal_code', w.postal_code, 'city', w.city, 'phone', w.phone, 'email', w.email, 'hours', w.hours, 'notes', w.notes, 'turnaround_days', w.turnaround_days) order by w.created_at) from concierge_laundry w where w.client_id = cid), '[]'::jsonb),
    'listings', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name, 'laundry_id', l.laundry_id, 'address', s.address, 'postal_code', s.postal_code, 'city', s.city) order by l.name) from concierge_listings l left join sites s on s.id = l.site_id where l.client_id = cid), '[]'::jsonb));
end $$;

create or replace function partner_laundry_save(p_secret text, p_id uuid, p jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare cid uuid := partner_client(p_secret); v_name text := left(trim(coalesce(p ->> 'name', '')), 120); v_kind text := coalesce(nullif(p ->> 'kind', ''), 'blanchisserie'); v_turn int := coalesce(nullif(p ->> 'turnaround_days', '')::int, 2); wid uuid := p_id;
begin
  if (select managed_by from partner_access where client_id = cid) is not null then raise exception 'ACCES_REFUSE: non disponible pour un propriétaire invité'; end if;
  if length(v_name) < 2 then raise exception 'ARGUMENT: donnez un nom au partenaire'; end if;
  if v_kind not in ('blanchisserie', 'pressing', 'laverie', 'autre') then v_kind := 'autre'; end if;
  if v_turn < 0 or v_turn > 14 then raise exception 'ARGUMENT: délai de lavage entre 0 et 14 jours'; end if;
  if coalesce(p ->> 'email', '') <> '' and (p ->> 'email') !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'ARGUMENT: e-mail invalide'; end if;
  if coalesce(p ->> 'postal_code', '') <> '' and (p ->> 'postal_code') !~ '^\d{5}$' then raise exception 'ARGUMENT: code postal à 5 chiffres'; end if;
  if wid is null then
    if (select count(*) from concierge_laundry where client_id = cid) >= 5 then raise exception 'ARGUMENT: 5 partenaires au plus'; end if;
    insert into concierge_laundry(client_id, name, kind, address, postal_code, city, phone, email, hours, notes, turnaround_days)
    values (cid, v_name, v_kind, left(nullif(trim(coalesce(p ->> 'address', '')), ''), 200), nullif(p ->> 'postal_code', ''), left(nullif(trim(coalesce(p ->> 'city', '')), ''), 100), left(nullif(trim(coalesce(p ->> 'phone', '')), ''), 40),
            left(nullif(lower(trim(coalesce(p ->> 'email', ''))), ''), 200), left(nullif(trim(coalesce(p ->> 'hours', '')), ''), 200), left(nullif(trim(coalesce(p ->> 'notes', '')), ''), 500), v_turn) returning id into wid;
  else
    update concierge_laundry set name = v_name, kind = v_kind, address = left(nullif(trim(coalesce(p ->> 'address', '')), ''), 200), postal_code = nullif(p ->> 'postal_code', ''), city = left(nullif(trim(coalesce(p ->> 'city', '')), ''), 100),
      phone = left(nullif(trim(coalesce(p ->> 'phone', '')), ''), 40), email = left(nullif(lower(trim(coalesce(p ->> 'email', ''))), ''), 200), hours = left(nullif(trim(coalesce(p ->> 'hours', '')), ''), 200),
      notes = left(nullif(trim(coalesce(p ->> 'notes', '')), ''), 500), turnaround_days = v_turn where id = wid and client_id = cid;
    if not found then raise exception 'INTROUVABLE: ce partenaire n''est pas le vôtre'; end if;
  end if;
  return wid;
end $$;

create or replace function partner_laundry_delete(p_secret text, p_id uuid) returns void language plpgsql security definer set search_path = public as $$
declare cid uuid := partner_client(p_secret);
begin
  delete from concierge_laundry where id = p_id and client_id = cid;
  if not found then raise exception 'INTROUVABLE: ce partenaire n''est pas le vôtre'; end if;
end $$;

create or replace function partner_listing_laundry(p_secret text, p_listing uuid, p_laundry uuid) returns void language plpgsql security definer set search_path = public as $$
declare cid uuid := partner_listing(p_secret, p_listing);
begin
  if p_laundry is not null and not exists (select 1 from concierge_laundry where id = p_laundry and client_id = cid) then raise exception 'INTROUVABLE: ce partenaire n''est pas le vôtre'; end if;
  update concierge_listings set laundry_id = p_laundry where id = p_listing;
end $$;

-- Planning du linge : à chaque départ, le linge sale est disponible ; le linge propre doit être revenu la veille de l'arrivée suivante.
-- « Déposer au plus tard » = veille de l'arrivée − délai de lavage du partenaire. Partenaire du logement, sinon le premier partenaire enregistré.
create or replace function partner_laundry_plan(p_secret text, p_days int default 21) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare cid uuid := partner_client(p_secret); today date := (now() at time zone 'Europe/Paris')::date; d int := least(greatest(coalesce(p_days, 21), 7), 60);
begin
  return coalesce((select jsonb_agg(x.o order by x.out_date) from (
    select s.check_out as out_date, jsonb_build_object('listing', l.name, 'listing_id', l.id, 'out', s.check_out, 'next_in', n.next_in, 'per_stay', l.linen_per_stay,
      'partner_id', w.id, 'partner', w.name, 'turnaround', w.turnaround_days,
      'back_by', case when n.next_in is not null then n.next_in - 1 end,
      'drop_by', case when n.next_in is not null and w.id is not null then greatest(s.check_out, n.next_in - 1 - w.turnaround_days) end,
      'late', n.next_in is not null and w.id is not null and (n.next_in - 1 - w.turnaround_days) < today,
      'too_short', n.next_in is not null and w.id is not null and (n.next_in - 1 - w.turnaround_days) < s.check_out) o
    from concierge_stays s join concierge_listings l on l.id = s.listing_id
    left join lateral (select min(s2.check_in) next_in from concierge_stays s2 where s2.listing_id = s.listing_id and not s2.cancelled and s2.check_in >= s.check_out and s2.id <> s.id) n on true
    left join lateral (select w2.* from concierge_laundry w2 where w2.client_id = cid and (w2.id = l.laundry_id or l.laundry_id is null) order by (w2.id = l.laundry_id) desc nulls last, w2.created_at limit 1) w on true
    where l.client_id = cid and not s.cancelled and s.check_out between today and today + d and s.check_out > s.check_in) x), '[]'::jsonb);
end $$;

do $$ declare f text; begin
  foreach f in array array['partner_laundry(text)', 'partner_laundry_save(text,uuid,jsonb)', 'partner_laundry_delete(text,uuid)', 'partner_listing_laundry(text,uuid,uuid)', 'partner_laundry_plan(text,int)'] loop
    execute format('revoke all on function %s from public', f);
    execute format('grant execute on function %s to anon, authenticated', f);
  end loop;
end $$;
