drop function if exists cleaner_zone_state(text);
drop function if exists cleaner_reset_zone(text);
alter table cleaners drop column if exists home_zone;
-- cleaner_set_zone : rejouer 0048_nettoyeurs_en_ligne.sql pour retrouver l'ancienne version.
