-- Position des clients et prospects (carte de prospection). Remplie à l'affichage de la carte via l'annuaire officiel des adresses.
alter table clients
  add column if not exists lat double precision,
  add column if not exists lng double precision,
  add column if not exists geo_tried_at timestamptz;
create index if not exists clients_geo_idx on clients (lat, lng) where lat is not null;
