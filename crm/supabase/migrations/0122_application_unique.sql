-- 0122 — Une seule application : factures du client dans son espace, compteur de ménages du nettoyeur.
-- Lecture seule : aucune donnée existante n'est modifiée.

-- Factures émises d'un client. Un propriétaire invité par une conciergerie n'y a pas accès (il ne paie pas ProClean).
-- Une facture validée mais jamais envoyée n'apparaît pas tant qu'elle n'est pas envoyée ou payée ; un brouillon ou une annulée, jamais.
create or replace function partner_invoices(p_secret text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare cid uuid := partner_client(p_secret);
begin
  if exists (select 1 from partner_access where client_id = cid and managed_by is not null) then raise exception 'ACCES_REFUSE: les factures ne concernent pas cet espace'; end if;
  return jsonb_build_object(
    'online', coalesce((select s.online_payment_enabled from app_settings s limit 1), false) and not (select c.is_reserved from clients c where c.id = cid),
    'invoices', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'number', i.number, 'subject', i.subject, 'issue_date', i.issue_date, 'due_date', i.due_date,
        'total_ttc', i.total_ttc, 'remaining', case when i.status = 'paye' then 0 else greatest(0, i.total_ttc - i.paid_amount) end, 'status', i.status, 'processing', coalesce(i.sepa_status = 'en_cours', false)) order by i.issue_date desc, i.number desc)
      from (select * from invoices where client_id = cid and number is not null and status in ('envoye', 'en_retard', 'paye') and (sent_at is not null or status = 'paye') order by issue_date desc, number desc limit 60) i), '[]'::jsonb));
end $$;

-- Ménages faits cette semaine et ce mois-ci (envoyés au contrôle ou validés), pour les étoiles de l'écran Gains.
create or replace function cleaner_progress(p_token text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c cleaners; today date := (now() at time zone 'Europe/Paris')::date; mon date; m0 date;
begin
  c := cleaner_by_token(p_token);
  mon := today - (extract(isodow from today)::int - 1);
  m0 := date_trunc('month', today)::date;
  return (select jsonb_build_object('week', count(*) filter (where j.job_date between mon and mon + 6), 'month', count(*) filter (where j.job_date >= m0 and j.job_date < (m0 + interval '1 month')::date))
    from cleaning_jobs j where j.cleaner_id = c.id and j.status in ('a_verifier', 'validee') and j.job_date >= least(mon, m0));
end $$;

revoke execute on function partner_invoices(text), cleaner_progress(text) from public;
grant execute on function partner_invoices(text), cleaner_progress(text) to anon, authenticated;
