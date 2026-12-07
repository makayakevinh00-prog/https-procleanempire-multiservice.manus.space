-- 0104 down : retour à dispatch_eligible de 0050 et suppression des ajouts (les comptes créés par inscription restent des clients).
create or replace function dispatch_eligible(c cleaners, j cleaning_jobs) returns boolean language sql stable as $$
  select c.status = 'actif' and cleaner_covers(c, j)
     and not exists (select 1 from cleaning_noshows n where n.job_id = j.id and n.cleaner_id = c.id)
     and not exists (
    select 1 from cleaning_jobs o where o.cleaner_id = c.id and o.id <> j.id and o.job_date = j.job_date and o.status in ('acceptee', 'a_verifier', 'a_reprendre') and o.window_start < j.window_end and j.window_start < o.window_end)
$$;
revoke all on function dispatch_eligible(cleaners, cleaning_jobs) from public, anon, authenticated;
drop function if exists partner_conflicts(text), concierge_feed_events(text), partner_feed_link(text, uuid, text, boolean), partner_remove_block(text, uuid), partner_add_block(text, uuid, date, date, text),
  partner_remove_calendar(text, uuid), partner_add_calendar(text, uuid, text, text), partner_calendars(text, uuid), concierge_stay_source(text, text, uuid),
  partner_set_cleaner_pref(text, uuid, text, boolean), partner_cleaners(text), partner_set_brand(text, jsonb), partner_profile(text), automation_partner_register(text, jsonb, text);
drop table if exists concierge_feed_links, concierge_blocks, concierge_calendars, cleaner_client_blocks, concierge_brand;
alter table partner_access drop column if exists kind;
