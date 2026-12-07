-- 0106 down : retour à dispatch_eligible de 0104 et à cleaner_accept_job de 0086.
drop trigger if exists cleaning_jobs_zz_own_team on cleaning_jobs;
drop function if exists trg_own_team_amounts();
create or replace function dispatch_eligible(c cleaners, j cleaning_jobs) returns boolean language sql stable as $$
  select c.status = 'actif' and cleaner_covers(c, j)
     and not exists (select 1 from cleaner_client_blocks b where b.cleaner_id = c.id and b.client_id = j.client_id)
     and not exists (select 1 from cleaning_noshows n where n.job_id = j.id and n.cleaner_id = c.id)
     and not exists (
    select 1 from cleaning_jobs o where o.cleaner_id = c.id and o.id <> j.id and o.job_date = j.job_date and o.status in ('acceptee', 'a_verifier', 'a_reprendre') and o.window_start < j.window_end and j.window_start < o.window_end)
$$;
revoke all on function dispatch_eligible(cleaners, cleaning_jobs) from public, anon, authenticated;
create or replace function cleaner_accept_job(p_token text, p_job uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare c cleaners; j cleaning_jobs; today date := (now() at time zone 'Europe/Paris')::date; fav boolean;
begin
  c := cleaner_by_token(p_token);
  if c.identity_status not in ('verifie', 'non_requis') then raise exception 'IDENTITE: vérifiez d''abord votre identité (pièce d''identité et selfie, 2 minutes) pour accepter des ménages'; end if;
  if c.certified_at is null then raise exception 'FORMATION: terminez d''abord la formation ProClean (révision puis tests) pour accepter des ménages'; end if;
  select * into j from cleaning_jobs where id = p_job for update;
  if not found or j.status <> 'ouverte' then raise exception 'INDISPONIBLE: ce ménage vient d''être pris ou n''est plus disponible'; end if;
  if j.postal_code like '75%' and coalesce(c.training_score, 0) < training_paris_min() then raise exception 'INDISPONIBLE: les ménages à Paris sont réservés aux nettoyeurs ayant au moins % % à la formation', training_paris_min(), '%'; end if;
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
drop function if exists partner_team_doc_remove(text, uuid), partner_team_doc_add(text, uuid, text, text, date), partner_team_listing(text, uuid, boolean), partner_team_settings(text, jsonb),
  partner_team_status(text, uuid, boolean), partner_team_add(text, jsonb), partner_team(text);
drop table if exists concierge_team_docs, concierge_team, concierge_team_settings;
alter table concierge_listings drop column if exists network_price_ht, drop column if exists own_team;
alter table cleaners drop column if exists private_client_id;
