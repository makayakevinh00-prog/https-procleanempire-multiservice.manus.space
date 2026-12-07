-- 0108 down
drop function if exists partner_laundry_plan(text, int), partner_listing_laundry(text, uuid, uuid), partner_laundry_delete(text, uuid), partner_laundry_save(text, uuid, jsonb), partner_laundry(text);
alter table concierge_listings drop column if exists laundry_id;
drop table if exists concierge_laundry;
