-- Retour arrière de 0120 : les passages et paiements déjà créés sont conservés.
drop trigger if exists cleaning_jobs_zz_billing on cleaning_jobs;
drop function if exists trg_job_to_billing();
drop function if exists owner_create_payouts(date, date);
create or replace function automation_create_payouts(p_secret text, p_start date, p_end date) returns jsonb language plpgsql security definer set search_path = public as $$
declare s marketplace_settings; r record; pid uuid; n int := 0; total numeric := 0;
begin
  perform automation_guard(p_secret);
  select * into s from marketplace_settings limit 1;
  if not coalesce(s.auto_payout, false) then return jsonb_build_object('payouts', 0, 'total', 0); end if;
  for r in select cleaner_id, sum(cleaner_amount) as amount, count(*) as jobs from cleaning_jobs where status = 'validee' and payout_id is null and cleaner_id is not null and validated_at < (p_end + 1)::timestamptz group by cleaner_id having sum(cleaner_amount) > 0
  loop
    insert into cleaning_payouts(cleaner_id, period_start, period_end, amount, jobs) values (r.cleaner_id, p_start, p_end, round(r.amount, 2), r.jobs) returning id into pid;
    update cleaning_jobs set payout_id = pid where status = 'validee' and payout_id is null and cleaner_id = r.cleaner_id and validated_at < (p_end + 1)::timestamptz;
    n := n + 1; total := total + r.amount;
  end loop;
  return jsonb_build_object('payouts', n, 'total', round(total, 2));
end $$;
drop function if exists _create_payouts(date, date);
