-- Retour arrière de 0125 : textes de 0106. Aucune donnée touchée.
create or replace function trg_own_team_amounts() returns trigger language plpgsql as $$
begin
  if new.listing_id is not null and exists (select 1 from concierge_listings l where l.id = new.listing_id and l.own_team) then
    new.price_ht := 0; new.cleaner_amount := 0; new.platform_amount := 0; new.logistics_amount := 0;
  end if;
  return new;
end $$;
create or replace function partner_team_listing(p_secret text, p_listing uuid, p_on boolean) returns void language plpgsql security definer set search_path = public as $$
declare cid uuid := partner_listing(p_secret, p_listing);
begin
  if coalesce(p_on, false) then
    if not exists (select 1 from concierge_team where client_id = cid and status = 'actif') then raise exception 'ARGUMENT: ajoutez d''abord un membre à votre équipe'; end if;
    update concierge_listings set network_price_ht = case when own_team then network_price_ht else cleaning_price_ht end, cleaning_price_ht = 0, own_team = true, updated_at = now() where id = p_listing;
  else
    update concierge_listings set cleaning_price_ht = case when own_team then network_price_ht else cleaning_price_ht end, network_price_ht = null, own_team = false, updated_at = now() where id = p_listing;
  end if;
end $$;

