-- 0123 — Les propriétaires aussi peuvent inviter leur entreprise de ménage ou leur nettoyeur indépendant (01/01/2027).
-- NON APPLIQUÉE en production : à lancer seulement après le go explicite de Kevinh, après la 0122.
-- Une seule fonction change, sur une seule ligne : qui a le droit d'ajouter un membre. Aucune table, aucune donnée touchée.
-- Un propriétaire invité par une conciergerie reste en lecture seule : c'est elle qui gère l'équipe.
create or replace function partner_team_add(p_secret text, p jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare cid uuid := partner_client(p_secret); v_kind text := coalesce(p ->> 'kind', ''); v_name text := left(trim(coalesce(p ->> 'name', '')), 120); v_email text := lower(trim(coalesce(p ->> 'email', '')));
        v_siret text := regexp_replace(coalesce(p ->> 'siret', ''), '\s', '', 'g'); s concierge_team_settings; depts text[]; cid_cleaner uuid; tid uuid;
begin
  if exists (select 1 from partner_access where client_id = cid and managed_by is not null) then raise exception 'ACCES_REFUSE: votre conciergerie gère déjà les nettoyeurs de vos logements'; end if;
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
