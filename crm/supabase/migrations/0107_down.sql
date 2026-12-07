-- 0107 down : retour à partner_profile de 0104.
create or replace function partner_profile(p_secret text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare cid uuid := partner_client(p_secret); k text; b concierge_brand; n text;
begin
  select kind into k from partner_access where client_id = cid;
  select * into b from concierge_brand where client_id = cid;
  select name into n from clients where id = cid;
  return jsonb_build_object('kind', k, 'name', n, 'display_name', coalesce(b.display_name, n),
    'primary', coalesce(b.primary_color, '#1d6fe0'), 'accent', coalesce(b.accent_color, '#0b1f4d'),
    'logo', case when b.logo is not null then 'data:' || b.logo_type || ';base64,' || replace(encode(b.logo, 'base64'), E'\n', '') end);
end $$;
drop function if exists partner_owner_live(text), partner_owner_view(text), partner_owner_new_link(text, uuid, text), partner_owner_active(text, uuid, boolean), partner_owner_set_listings(text, uuid, uuid[]),
  partner_owner_invite(text, jsonb, text), partner_owners(text), partner_conciergerie(text);
drop table if exists concierge_owner_listings;
alter table partner_access drop column if exists managed_by;
