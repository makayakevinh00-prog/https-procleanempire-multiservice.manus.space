-- 0125 — Équipe propre : l'argent des ménages déjà pris par le réseau ne bouge jamais (01/01/2027).
-- NON APPLIQUÉE en production : à lancer seulement après le go explicite de Kevinh, juste après 0106, 0123 et 0124.
-- Avant : passer un logement en « équipe propre » mettait à 0 la paie et la facture d'un ménage déjà accepté ou fait par un nettoyeur du réseau.
-- Après : seuls les ménages libres et ceux de l'équipe sont à 0. De retour au réseau, les ménages libres à venir retrouvent leur tarif.
-- Deux fonctions remplacées, aucune ligne existante modifiée.
create or replace function trg_own_team_amounts() returns trigger language plpgsql as $$
begin
  if new.listing_id is not null and exists (select 1 from concierge_listings l where l.id = new.listing_id and l.own_team)
     and ((new.cleaner_id is null and new.status = 'ouverte') or exists (select 1 from cleaners c where c.id = new.cleaner_id and c.private_client_id = new.client_id)) then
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
    update cleaning_jobs j set price_ht = l.cleaning_price_ht from concierge_listings l
      where l.id = p_listing and j.listing_id = l.id and j.status = 'ouverte' and j.cleaner_id is null and j.price_ht = 0 and j.job_date >= (now() at time zone 'Europe/Paris')::date and l.cleaning_price_ht > 0;
  end if;
end $$;

