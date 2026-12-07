-- 0102 — Nettoyeur : la date d'arrivée du prochain voyageur est ajoutée aux ménages (lecture seule, aucune donnée modifiée).
-- Les réservations ne gardent que des dates (pas d'heure d'arrivée) : l'application affiche donc le jour, et une heure standard indiquée comme telle.
create or replace function cleaner_my_jobs(p_token text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c cleaners; today date := (now() at time zone 'Europe/Paris')::date; need boolean; has_ref boolean := to_regclass('public.concierge_listings') is not null;
begin
  c := cleaner_by_token(p_token);
  select require_photos into need from marketplace_settings limit 1;
  return jsonb_build_object('require_photos', coalesce(need, true), 'jobs', coalesce((select jsonb_agg(jsonb_build_object('id', j.id, 'title', j.title, 'date', j.job_date, 'window_start', j.window_start, 'window_end', j.window_end, 'hours', j.duration_hours,
        'city', j.city, 'postal_code', j.postal_code, 'address', j.address, 'access_notes', j.access_notes, 'amount', j.cleaner_amount, 'status', j.status,
        'cleaner_note', j.cleaner_note, 'review_note', j.review_note, 'departure', j.departure, 'arrived_at', j.arrived_at, 'validated_by', j.validated_by,
        'guide', case when has_ref and j.listing_id is not null then cleaning_job_guide(j.listing_id) end,
        'next_arrival', case when has_ref and j.listing_id is not null then (select min(s.check_in) from concierge_stays s where s.listing_id = j.listing_id and not s.cancelled and s.check_in >= j.job_date) end,
        'clean_linen', cleaning_job_linen(j.id),
        'photos_before', (select count(*) from cleaning_job_photos p where p.job_id = j.id and p.kind = 'avant'),
        'photos_after', (select count(*) from cleaning_job_photos p where p.job_id = j.id and p.kind = 'apres'),
        'linen_washed', j.linen_washed, 'linen_bonus', j.linen_bonus, 'before_report', j.before_report, 'ai_status', j.ai_status, 'ai_report', j.ai_report,
        'linen', (select jsonb_build_object('status', l.status, 'method', l.method, 'tracking', l.tracking) from cleaning_linen l where l.job_id = j.id)) order by j.job_date, j.window_start)
      from cleaning_jobs j where j.cleaner_id = c.id and (j.status in ('acceptee', 'a_verifier', 'a_reprendre') or (j.status = 'validee' and j.job_date >= today - 30))), '[]'::jsonb));
end $$;
