-- 0120 — Du ménage à la paie, sans trou.
-- 1. Un ménage réservé sur le site ou ajouté à la main entre dans la facturation du client dès qu'il est validé
--    (avant : le nettoyeur était payé, mais le client n'était jamais facturé).
-- 2. Un ménage ne peut plus être payé deux fois si la création des paiements est lancée deux fois en même temps.
-- Aucune ligne existante n'est modifiée : seuls les ménages validés après cette mise à jour sont concernés.

create or replace function trg_job_to_billing() returns trigger language plpgsql security definer set search_path = public as $$
declare iid uuid; under_contract boolean;
begin
  -- Client sous contrat : le ménage est peut-être déjà compris dans son forfait, le patron tranche (« à valider »).
  select exists (select 1 from contracts k where k.client_id = new.client_id and k.status = 'actif'
                   and coalesce(k.start_date, new.job_date) <= new.job_date and coalesce(k.end_date, new.job_date) >= new.job_date) into under_contract;
  insert into interventions (client_id, title, scheduled_date, start_time, duration_hours, site_address, billable, quantity, unit_price_ht, vat_rate, assignee, source_key, stage)
    values (new.client_id, new.title, new.job_date, new.window_start, new.duration_hours, new.address, true, 1, new.price_ht,
            (select default_vat_rate from app_settings limit 1), coalesce((select full_name from cleaners where id = new.cleaner_id), 'Nettoyeur'),
            'menage:' || new.id, case when under_contract then 'terminee' else 'validee' end)
    on conflict (source_key) do nothing returning id into iid;
  if iid is not null then update cleaning_jobs set intervention_id = iid where id = new.id; end if;
  return null;
end $$;
revoke all on function trg_job_to_billing() from public, anon, authenticated;
drop trigger if exists cleaning_jobs_zz_billing on cleaning_jobs;
create trigger cleaning_jobs_zz_billing after update of status on cleaning_jobs
  for each row when (new.status = 'validee' and old.status is distinct from 'validee' and new.intervention_id is null and new.client_id is not null and new.price_ht > 0)
  execute function trg_job_to_billing();

-- Un paiement par nettoyeur, avec exactement les ménages comptés. Le nettoyeur est verrouillé, comme dans sa propre demande de virement.
create or replace function _create_payouts(p_start date, p_end date) returns jsonb language plpgsql security definer set search_path = public as $$
declare c uuid; ids uuid[]; total numeric; pid uuid; n int := 0; grand numeric := 0;
begin
  for c in select id from cleaners where id in (select cleaner_id from cleaning_jobs where status = 'validee' and payout_id is null) order by id for update loop
    select array_agg(id), round(coalesce(sum(cleaner_amount), 0), 2) into ids, total from cleaning_jobs
      where cleaner_id = c and status = 'validee' and payout_id is null and validated_at < ((p_end + 1)::timestamp at time zone 'Europe/Paris');
    continue when ids is null or total <= 0;
    insert into cleaning_payouts (cleaner_id, period_start, period_end, amount, jobs) values (c, p_start, p_end, total, cardinality(ids)) returning id into pid;
    update cleaning_jobs set payout_id = pid where id = any(ids);
    n := n + 1; grand := grand + total;
  end loop;
  return jsonb_build_object('payouts', n, 'total', grand);
end $$;
revoke all on function _create_payouts(date, date) from public, anon, authenticated;

create or replace function automation_create_payouts(p_secret text, p_start date, p_end date) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform automation_guard(p_secret);
  if not coalesce((select auto_payout from marketplace_settings limit 1), false) then return jsonb_build_object('payouts', 0, 'total', 0); end if;
  return _create_payouts(p_start, p_end);
end $$;

create or replace function owner_create_payouts(p_start date, p_end date) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not is_owner() then raise exception 'ACCES_REFUSE'; end if;
  return _create_payouts(p_start, p_end);
end $$;
revoke all on function owner_create_payouts(date, date) from public, anon;
grant execute on function owner_create_payouts(date, date) to authenticated;
