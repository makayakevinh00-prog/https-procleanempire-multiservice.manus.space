-- 0103 — « Travailler ici » (ex-« Y aller ») ne perd plus l'adresse : le secteur d'origine est mis de côté et on peut y revenir en un clic.
alter table cleaners add column if not exists home_zone jsonb;

create or replace function cleaner_set_zone(p_token text, p_postal text, p_city text, p_lat double precision, p_lng double precision) returns void language plpgsql security definer set search_path = public as $$
declare c cleaners;
begin
  c := cleaner_by_token(p_token);
  if coalesce(p_postal, '') !~ '^\d{5}$' then raise exception 'ARGUMENT: code postal à 5 chiffres obligatoire'; end if;
  if (p_lat is null) <> (p_lng is null) or (p_lat is not null and (p_lat not between 41 and 52 or p_lng not between -6 and 10)) then raise exception 'ARGUMENT: position hors de France métropolitaine'; end if;
  -- Le secteur d'origine n'est mis de côté qu'une fois : changer plusieurs fois de zone ne l'écrase pas.
  if c.home_zone is null then
    update cleaners set home_zone = jsonb_build_object('postal_code', c.postal_code, 'city', c.city, 'address_line', c.address_line, 'lat', c.lat, 'lng', c.lng, 'departments', to_jsonb(c.departments)) where id = c.id;
  end if;
  update cleaners set postal_code = p_postal, city = left(nullif(trim(coalesce(p_city, '')), ''), 100), lat = p_lat, lng = p_lng, address_line = null,
         departments = array[left(p_postal, case when left(p_postal, 2) in ('97', '98') then 3 else 2 end)] where id = c.id;
end $$;
revoke all on function cleaner_set_zone(text, text, text, double precision, double precision) from public;
grant execute on function cleaner_set_zone(text, text, text, double precision, double precision) to anon, authenticated;

-- Retour au secteur d'origine.
create or replace function cleaner_reset_zone(p_token text) returns void language plpgsql security definer set search_path = public as $$
declare c cleaners; h jsonb;
begin
  c := cleaner_by_token(p_token);
  h := c.home_zone;
  if h is null then raise exception 'ARGUMENT: aucun secteur d''origine à retrouver'; end if;
  update cleaners set postal_code = h ->> 'postal_code', city = h ->> 'city', address_line = h ->> 'address_line',
         lat = (h ->> 'lat')::double precision, lng = (h ->> 'lng')::double precision,
         departments = coalesce((select array_agg(x) from jsonb_array_elements_text(h -> 'departments') x), departments), home_zone = null where id = c.id;
end $$;
revoke all on function cleaner_reset_zone(text) from public;
grant execute on function cleaner_reset_zone(text) to anon, authenticated;

-- État du secteur : temporaire ou non, et lequel est le secteur d'origine.
create or replace function cleaner_zone_state(p_token text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c cleaners;
begin
  c := cleaner_by_token(p_token);
  return jsonb_build_object('temporary', c.home_zone is not null, 'current', nullif(trim(coalesce(c.city, '') || ' ' || coalesce(c.postal_code, '')), ''),
                            'home', case when c.home_zone is null then null else nullif(trim(coalesce(c.home_zone ->> 'city', '') || ' ' || coalesce(c.home_zone ->> 'postal_code', '')), '') end);
end $$;
revoke all on function cleaner_zone_state(text) from public;
grant execute on function cleaner_zone_state(text) to anon, authenticated;
