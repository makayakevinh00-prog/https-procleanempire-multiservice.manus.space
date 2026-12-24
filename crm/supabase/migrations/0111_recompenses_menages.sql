-- Récompenses de l'application nettoyeur : nombre de ménages faits cette semaine et ce mois-ci.
-- Ajoute deux compteurs à cleaner_overview, sans rien retirer : l'ancienne application continue de fonctionner.
create or replace function cleaner_overview(p_token text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c cleaners; s marketplace_settings; today date := (now() at time zone 'Europe/Paris')::date; mon date; first_of_month date := date_trunc('month', (now() at time zone 'Europe/Paris'))::date;
begin
  c := cleaner_by_token(p_token);
  mon := today - (extract(isodow from today)::int - 1);
  select * into s from marketplace_settings limit 1;
  return jsonb_build_object('name', c.full_name, 'email', c.email, 'phone', c.phone, 'departments', c.departments, 'city', c.city, 'has_iban', c.iban is not null,
    'address_line', c.address_line, 'postal_code', c.postal_code, 'radius_km', c.radius_km, 'has_location', c.lat is not null, 'online', c.online,
    'iban_hint', case when c.iban is null then null else '•••• ' || right(c.iban, 4) end,
    'window_start', s.window_start, 'window_end', s.window_end, 'max_end', s.max_end,
    'reliability', cleaner_reliability(c),
    'done', (select count(*) from cleaning_jobs j where j.cleaner_id = c.id and j.status = 'validee'),
    'week_jobs', (select count(*) from cleaning_jobs j where j.cleaner_id = c.id and j.status in ('a_verifier', 'validee') and j.job_date between mon and mon + 6),
    'month_jobs', (select count(*) from cleaning_jobs j where j.cleaner_id = c.id and j.status in ('a_verifier', 'validee') and j.job_date >= first_of_month and j.job_date < first_of_month + interval '1 month'),
    'today_amount', coalesce((select sum(cleaner_amount) from cleaning_jobs j where j.cleaner_id = c.id and j.status in ('acceptee', 'a_verifier', 'a_reprendre', 'validee') and j.job_date = today), 0),
    'week_amount', coalesce((select sum(cleaner_amount) from cleaning_jobs j where j.cleaner_id = c.id and j.status in ('acceptee', 'a_verifier', 'a_reprendre', 'validee') and j.job_date between mon and mon + 6), 0),
    'pending_amount', coalesce((select sum(cleaner_amount) from cleaning_jobs j where j.cleaner_id = c.id and j.status in ('acceptee', 'a_verifier', 'a_reprendre')), 0),
    'to_pay_amount', coalesce((select sum(cleaner_amount) from cleaning_jobs j where j.cleaner_id = c.id and j.status = 'validee' and j.payout_id is null), 0),
    'in_payout_amount', coalesce((select sum(amount) from cleaning_payouts p where p.cleaner_id = c.id and p.status = 'a_payer'), 0),
    'paid_amount', coalesce((select sum(amount) from cleaning_payouts p where p.cleaner_id = c.id and p.status = 'paye'), 0),
    'payouts', coalesce((select jsonb_agg(jsonb_build_object('period_start', p.period_start, 'period_end', p.period_end, 'amount', p.amount, 'jobs', p.jobs, 'status', p.status, 'paid_on', p.paid_on) order by p.period_end desc) from (select * from cleaning_payouts where cleaner_id = c.id order by period_end desc limit 24) p), '[]'::jsonb));
end $$;
