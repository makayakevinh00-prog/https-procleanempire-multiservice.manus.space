-- Prospection : type de structure, interlocuteur, rappel programmé, rendez-vous et suivi des appels sur la fiche prospect.
alter table clients
  add column if not exists segment text check (segment in ('conciergerie','proprietaire','entreprise','copropriete','particulier','autre')),
  add column if not exists contact_name text,
  add column if not exists contact_role text,
  add column if not exists next_call_at timestamptz,
  add column if not exists next_call_note text,
  add column if not exists appointment_at timestamptz,
  add column if not exists appointment_place text,
  add column if not exists last_call_at timestamptz,
  add column if not exists last_call_outcome text check (last_call_outcome in ('pas_de_reponse','repondeur','a_rappeler','interesse','rdv_pris','deja_prestataire','pas_interesse','faux_numero')),
  add column if not exists call_count integer not null default 0;

create index if not exists clients_next_call_idx on clients (next_call_at) where next_call_at is not null;
create index if not exists clients_appointment_idx on clients (appointment_at) where appointment_at is not null;

-- Classement des prospects existants d'après leur nom (corrigeable ensuite depuis la page Prospection).
update clients set segment = case
  when name ilike '%concierg%' or name ilike '%bnb%' or name ilike '%welidays%' or name ilike '%clickyourflat%' or name ilike '%key to happiness%' or name ilike '%l''agence 360%' then 'conciergerie'
  when name ilike 'propriétaire airbnb%' or name ilike 'proprietaire airbnb%' then 'proprietaire'
  when kind = 'particulier' then 'particulier'
  else 'entreprise' end
where status = 'prospect' and segment is null;
