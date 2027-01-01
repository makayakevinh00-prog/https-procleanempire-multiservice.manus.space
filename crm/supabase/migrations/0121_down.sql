-- Retour arrière de 0121 : séjours et ménages déjà créés sont conservés.
create or replace function concierge_apply_core(p_listing uuid, p_events jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare l record; today date := (now() at time zone 'Europe/Paris')::date; uids text[]; s record; iid uuid; ex record; urgent boolean; has_ex boolean; ttl text; n_new int := 0; n_moved int := 0; n_gone int := 0;
begin
  select * into l from concierge_listings where id = p_listing;
  if not found then return jsonb_build_object('created', 0); end if;
  select coalesce(array_agg(e ->> 'uid'), '{}') into uids from jsonb_array_elements(coalesce(p_events, '[]'::jsonb)) e;
  insert into concierge_stays(listing_id, uid, check_in, check_out, summary, cancelled, updated_at)
  select p_listing, e ->> 'uid', (e ->> 'checkIn')::date, (e ->> 'checkOut')::date, nullif(e ->> 'summary', ''), false, now() from jsonb_array_elements(coalesce(p_events, '[]'::jsonb)) e
  on conflict (listing_id, uid) do update set check_in = excluded.check_in, check_out = excluded.check_out, summary = excluded.summary, cancelled = false, updated_at = now();
  update concierge_stays cs set cancelled = true, updated_at = now() where cs.listing_id = p_listing and not cs.cancelled and cs.check_out >= today and not (cs.uid = any(uids));
  update concierge_listings set last_sync_at = now(), last_sync_error = null where id = p_listing;
  if not l.auto_cleaning or exists (select 1 from concierge_automations where key = 'menages' and not enabled) then return jsonb_build_object('created', 0, 'moved', 0, 'cancelled', 0); end if;
  for s in select * from concierge_stays where listing_id = p_listing and check_out between today and today + 60 order by check_out loop
    select * into ex from interventions where source_key = 'conc:' || s.id;
    has_ex := found;
    if s.cancelled then
      if has_ex and ex.stage in ('brouillon', 'planifiee', 'affectee') then
        update interventions set stage = 'annulee' where id = ex.id; n_gone := n_gone + 1;
        update cleaning_jobs set status = 'annulee' where intervention_id = ex.id and status in ('ouverte', 'acceptee', 'a_reprendre');
      end if;
      continue;
    end if;
    urgent := exists (select 1 from concierge_stays o where o.listing_id = p_listing and o.id <> s.id and not o.cancelled and o.check_in = s.check_out);
    ttl := 'Ménage — ' || l.name || case when urgent then ' (arrivée le même jour)' else '' end;
    if not has_ex then
      insert into interventions(client_id, contract_id, site_id, title, scheduled_date, start_time, duration_hours, staff_id, quantity, unit_price_ht, vat_rate, billable, source_key, stage, activity)
      values (l.client_id, l.contract_id, l.site_id, ttl, s.check_out, l.checkout_time, l.cleaning_hours, l.staff_id, 1, case when coalesce(l.cleaning_price_ht, 0) > 0 then l.cleaning_price_ht end, 20, coalesce(l.cleaning_price_ht, 0) > 0,
              'conc:' || s.id, case when l.staff_id is not null then 'affectee' else 'planifiee' end, 'nettoyage_airbnb') returning id into iid;
      update concierge_stays set intervention_id = iid where id = s.id;
      n_new := n_new + 1;
    elsif ex.stage in ('brouillon', 'planifiee', 'affectee') and (ex.scheduled_date <> s.check_out or ex.title <> ttl or left(coalesce(ex.start_time::text, ''), 5) <> left(l.checkout_time::text, 5)) then
      update interventions set scheduled_date = s.check_out, start_time = l.checkout_time, title = ttl where id = ex.id;
      update cleaning_jobs set job_date = s.check_out, title = ttl where intervention_id = ex.id and status in ('ouverte', 'acceptee');
      n_moved := n_moved + 1;
    end if;
  end loop;
  return jsonb_build_object('created', n_new, 'moved', n_moved, 'cancelled', n_gone);
end $$;

create or replace function _publish_intervention_job(p_iid uuid) returns boolean language plpgsql security definer set search_path = public as $$
declare s marketplace_settings; today date := (now() at time zone 'Europe/Paris')::date; r record; cnt int := 0;
begin
  select * into s from marketplace_settings limit 1;
  if not coalesce(s.auto_publish, false) then return false; end if;
  select i.id as iid, i.client_id, i.title, i.scheduled_date, i.duration_hours, l.id as lid, l.cleaning_price_ht, l.cleaning_hours,
         coalesce(sx.postal_code, c.postal_code) as postal, coalesce(sx.city, c.city) as city, coalesce(sx.address, i.site_address, c.address) as addr, sx.access_notes
    into r
    from interventions i
    join clients c on c.id = i.client_id
    join lateral (
      select l2.* from concierge_listings l2
       where (i.source_key like 'conc:%' and l2.id = (select st.listing_id from concierge_stays st where st.id::text = substr(i.source_key, 6)))
          or (coalesce(i.source_key, '') not like 'conc:%' and i.title ~* '(ménage|menage|nettoyage)'
              and ((i.site_id is not null and l2.site_id = i.site_id)
                   or (l2.client_id = i.client_id and (select count(*) from concierge_listings x where x.client_id = i.client_id) = 1)))
       order by (l2.site_id = i.site_id) desc nulls last limit 1
    ) l on true
    left join sites sx on sx.id = l.site_id
   where i.id = p_iid and i.staff_id is null and i.assignee is null
     and i.scheduled_date between today and today + 60
     and i.stage not in ('annulee', 'terminee', 'a_verifier', 'validee', 'facturable', 'facturee')
     and l.cleaning_price_ht is not null and coalesce(sx.postal_code, c.postal_code) is not null and not c.is_reserved
     and not exists (select 1 from cleaning_jobs j where j.intervention_id = i.id);
  if not found then return false; end if;
  insert into cleaning_jobs(intervention_id, listing_id, client_id, title, job_date, window_start, window_end, duration_hours, city, postal_code, address, access_notes, price_ht, priority_until)
  values (r.iid, r.lid, r.client_id, r.title, r.scheduled_date, s.window_start, s.window_end, coalesce(r.cleaning_hours, r.duration_hours), r.city, r.postal, r.addr, r.access_notes, r.cleaning_price_ht,
          case when s.priority_minutes > 0 and exists (select 1 from cleaner_favorites f where f.client_id = r.client_id) then now() + make_interval(mins => s.priority_minutes) end)
  on conflict (intervention_id) do nothing;
  get diagnostics cnt = row_count;
  return cnt > 0;
end $$;

create or replace function automation_publish_cleaning_jobs(p_secret text) returns int language plpgsql security definer set search_path = public as $$
declare today date := (now() at time zone 'Europe/Paris')::date; n int := 0; r record;
begin
  perform automation_guard(p_secret);
  for r in select i.id from interventions i where i.staff_id is null and i.assignee is null and i.scheduled_date between today and today + 60
              and not exists (select 1 from cleaning_jobs j where j.intervention_id = i.id) loop
    if _publish_intervention_job(r.id) then n := n + 1; end if;
  end loop;
  return n;
end $$;

drop function if exists automation_concierge_apply_calendar(text, uuid, jsonb);
drop function if exists automation_concierge_calendars(text);
drop function if exists automation_calendar_sync_error(text, uuid, text);
drop function if exists _concierge_apply(uuid, jsonb, uuid);
