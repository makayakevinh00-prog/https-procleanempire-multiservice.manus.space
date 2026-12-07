-- 0103 — Hors ligne : un nettoyeur ne voit AUCUNE mission ouverte (07/12/2026).
-- NON APPLIQUÉE : à lancer seulement après le go explicite de Kevinh.
-- L'application masque déjà les missions hors ligne ; cette migration le garantit aussi côté serveur.
-- Reprend cleaner_open_jobs de 0069 et ajoute le test « en ligne ».
create or replace function cleaner_open_jobs(p_token text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c cleaners; today date := (now() at time zone 'Europe/Paris')::date;
begin
  c := cleaner_by_token(p_token);
  if not coalesce(c.online, false) then return jsonb_build_object('jobs', '[]'::jsonb); end if;
  return jsonb_build_object('jobs', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'title', x.title, 'date', x.job_date, 'window_start', x.window_start, 'window_end', x.window_end, 'hours', x.duration_hours,
        'city', x.city, 'postal_code', x.postal_code, 'amount', x.cleaner_amount, 'distance_km', x.km,
        'favorite', x.fav, 'priority_until', case when x.priority_until > now() then x.priority_until else null end, 'rank', x.rk,
        'reserved_until', case when x.rk is null then null
                               when now() - x.created_at < interval '2 minutes' then x.created_at + interval '2 minutes'
                               when now() - x.created_at < interval '5 minutes' then x.created_at + interval '5 minutes' end,
        'reserved_for', case when x.rk is null then null
                             when now() - x.created_at < interval '2 minutes' then 3
                             when now() - x.created_at < interval '5 minutes' then 10 end) order by x.job_date, x.km nulls last, x.window_start)
      from (select j.*, case when c.lat is not null and j.lat is not null then round(geo_km(case when c.last_seen_at > now() - interval '10 minutes' and c.last_lat is not null then c.last_lat else c.lat end, case when c.last_seen_at > now() - interval '10 minutes' and c.last_lat is not null then c.last_lng else c.lng end, j.lat, j.lng)::numeric, 1) end as km,
                   exists (select 1 from cleaner_favorites f where f.cleaner_id = c.id and f.client_id = j.client_id) as fav,
                   dispatch_rank(c, j) as rk
              from cleaning_jobs j where j.status = 'ouverte' and j.job_date >= today and dispatch_visible(c, j)) x
     where (x.priority_until is null or x.priority_until <= now() or x.fav)), '[]'::jsonb));
end $$;
