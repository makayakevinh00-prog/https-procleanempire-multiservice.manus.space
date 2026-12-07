-- 0105 — Tableau de bord conciergerie : planning multi-logements, agenda, alertes, chiffres du mois (07/12/2026).
-- NON APPLIQUÉE : à lancer après le go de Kevinh. Une seule fonction de lecture, aucune table, aucune donnée modifiée.
-- Dates, statuts et prix de vente du ménage seulement : jamais la rémunération du nettoyeur, son IBAN, son SIRET ni son téléphone.
create or replace function partner_planning(p_secret text, p_days int default 30) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare cid uuid := partner_client(p_secret); today date := (now() at time zone 'Europe/Paris')::date; d int := least(greatest(coalesce(p_days, 30), 7), 60);
        m0 date := date_trunc('month', (now() at time zone 'Europe/Paris'))::date; n_l int;
begin
  select count(*) into n_l from concierge_listings where client_id = cid;
  return jsonb_build_object(
    'today', today, 'days', d,
    'listings', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name) order by l.name) from concierge_listings l where l.client_id = cid), '[]'::jsonb),
    'stays', coalesce((select jsonb_agg(jsonb_build_object('l', s.listing_id, 'in', s.check_in, 'out', s.check_out, 'src', concierge_stay_source(s.uid, s.summary, s.listing_id)) order by s.check_in)
        from concierge_stays s join concierge_listings l on l.id = s.listing_id where l.client_id = cid and not s.cancelled and s.check_out >= today - 1 and s.check_in <= today + d), '[]'::jsonb),
    'blocks', coalesce((select jsonb_agg(jsonb_build_object('l', b.listing_id, 'start', b.start_date, 'end', b.end_date) order by b.start_date)
        from concierge_blocks b join concierge_listings l on l.id = b.listing_id where l.client_id = cid and b.end_date >= today and b.start_date <= today + d), '[]'::jsonb),
    'jobs', coalesce((select jsonb_agg(jsonb_build_object('id', j.id, 'l', j.listing_id, 'date', j.job_date, 'status', j.status, 'has_cleaner', j.cleaner_id is not null, 'arrived', j.arrived_at is not null) order by j.job_date)
        from cleaning_jobs j where j.client_id = cid and j.status <> 'annulee' and j.job_date between today - 1 and today + d), '[]'::jsonb),
    'alerts', jsonb_build_object(
      'unassigned', coalesce((select jsonb_agg(jsonb_build_object('id', j.id, 'listing', coalesce(l.name, j.title), 'date', j.job_date, 'start', j.window_start) order by j.job_date, j.window_start)
          from cleaning_jobs j left join concierge_listings l on l.id = j.listing_id where j.client_id = cid and j.status = 'ouverte' and j.job_date between today and today + 3), '[]'::jsonb),
      'redo', coalesce((select jsonb_agg(jsonb_build_object('id', j.id, 'listing', coalesce(l.name, j.title), 'date', j.job_date) order by j.job_date)
          from cleaning_jobs j left join concierge_listings l on l.id = j.listing_id where j.client_id = cid and j.status = 'a_reprendre'), '[]'::jsonb),
      'tight', coalesce((select jsonb_agg(jsonb_build_object('listing', l.name, 'date', a.check_out) order by a.check_out)
          from concierge_stays a join concierge_stays b on b.listing_id = a.listing_id and b.id <> a.id and b.check_in = a.check_out join concierge_listings l on l.id = a.listing_id
          where l.client_id = cid and not a.cancelled and not b.cancelled and a.check_out between today and today + 14), '[]'::jsonb)),
    'kpi', jsonb_build_object(
      'done_month', (select count(*) from cleaning_jobs j where j.client_id = cid and j.status = 'validee' and j.job_date >= m0),
      'redo_month', (select count(*) from cleaning_jobs j where j.client_id = cid and j.job_date >= m0 and j.review_note is not null),
      'cost_month', (select coalesce(sum(j.price_ht), 0) from cleaning_jobs j where j.client_id = cid and j.status = 'validee' and j.job_date >= m0),
      'avg_minutes', (select round(avg(extract(epoch from (j.done_at - j.arrived_at)) / 60))::int from cleaning_jobs j where j.client_id = cid and j.status = 'validee' and j.job_date >= m0 and j.arrived_at is not null and j.done_at is not null and j.done_at > j.arrived_at),
      'occupancy_pct', case when n_l = 0 then null else (select round(100.0 * coalesce(sum(greatest(0, least(s.check_out, today + d) - greatest(s.check_in, today))), 0) / (n_l * d), 1)
          from concierge_stays s join concierge_listings l on l.id = s.listing_id where l.client_id = cid and not s.cancelled and s.check_out > today and s.check_in < today + d) end,
      'by_listing', coalesce((select jsonb_agg(jsonb_build_object('listing', x.name, 'n', x.n, 'cost', x.cost) order by x.cost desc) from (
          select coalesce(l.name, 'Autre') name, count(*) n, coalesce(sum(j.price_ht), 0) cost from cleaning_jobs j left join concierge_listings l on l.id = j.listing_id
          where j.client_id = cid and j.status = 'validee' and j.job_date >= m0 group by 1) x), '[]'::jsonb)));
end $$;
revoke all on function partner_planning(text, int) from public;
grant execute on function partner_planning(text, int) to anon, authenticated;
