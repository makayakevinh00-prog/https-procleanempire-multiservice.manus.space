-- 0102 — Application nettoyeur : une seule distance partout, rayon respecté, créneaux passés masqués, vraie raison quand la liste est vide.
-- Avant : la distance affichée partait du GPS (en ligne) ou de l'adresse (hors ligne) alors que le rayon se testait toujours depuis l'adresse.
-- Maintenant : la distance affichée part TOUJOURS de l'adresse (ou du secteur choisi) du nettoyeur, comme le rayon. Le GPS ne sert qu'au trajet en direct.
create or replace function cleaner_open_jobs(p_token text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c cleaners; today date := (now() at time zone 'Europe/Paris')::date; nowt time := (now() at time zone 'Europe/Paris')::time; outside int;
begin
  c := cleaner_by_token(p_token);
  -- Ménages ouverts à venir qui existent mais hors du secteur du nettoyeur : sert à expliquer une liste vide.
  select count(*)::int into outside from cleaning_jobs j
   where j.status = 'ouverte' and (j.job_date > today or (j.job_date = today and j.window_end > nowt)) and not cleaner_covers(c, j);
  return jsonb_build_object('outside', outside, 'distance_from', 'adresse', 'jobs', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'title', x.title, 'date', x.job_date, 'window_start', x.window_start, 'window_end', x.window_end, 'hours', x.duration_hours,
        'city', x.city, 'postal_code', x.postal_code, 'amount', x.cleaner_amount, 'distance_km', x.km,
        -- Fiche détail avant d'accepter : pièces, tâches, durée estimée, prime de lavage des draps (sans adresse ni code d'accès).
        'rooms', coalesce(to_jsonb(x.rooms), '[]'::jsonb), 'est_minutes', x.est_minutes,
        'tasks', coalesce((select jsonb_agg(e ->> 'label') from jsonb_array_elements(case when jsonb_typeof(x.checklist) = 'array' then x.checklist else '[]'::jsonb end) e), '[]'::jsonb),
        'linen_prime', (select linen_bonus from marketplace_settings limit 1),
        'favorite', x.fav, 'priority_until', case when x.priority_until > now() then x.priority_until else null end,
        -- « Mieux placé » seulement si c'est vrai ET dans le rayon : en ligne, distance connue, dans le rayon.
        'rank', case when x.km is not null and x.km <= c.radius_km then x.rk end,
        'reserved_until', case when x.rk is null or x.km is null or x.km > c.radius_km then null
                               when now() - x.created_at < interval '2 minutes' then x.created_at + interval '2 minutes'
                               when now() - x.created_at < interval '5 minutes' then x.created_at + interval '5 minutes' end,
        'reserved_for', case when x.rk is null or x.km is null or x.km > c.radius_km then null
                             when now() - x.created_at < interval '2 minutes' then 3
                             when now() - x.created_at < interval '5 minutes' then 10 end) order by x.job_date, x.km nulls last, x.window_start)
      from (select j.*, case when c.lat is not null and j.lat is not null then round(geo_km(c.lat, c.lng, j.lat, j.lng)::numeric, 1) end as km,
                   exists (select 1 from cleaner_favorites f where f.cleaner_id = c.id and f.client_id = j.client_id) as fav,
                   case when c.online then dispatch_rank(c, j) end as rk
              from cleaning_jobs j
             where j.status = 'ouverte' and dispatch_visible(c, j)
               -- un créneau déjà fini aujourd'hui n'est plus proposé
               and (j.job_date > today or (j.job_date = today and j.window_end > nowt))) x
     where (x.priority_until is null or x.priority_until <= now() or x.fav)), '[]'::jsonb));
end $$;
