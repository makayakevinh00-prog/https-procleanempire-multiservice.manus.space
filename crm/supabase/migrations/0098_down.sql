drop index if exists public.clients_appointment_idx;
drop index if exists public.clients_next_call_idx;
alter table public.clients
  drop column if exists call_count, drop column if exists last_call_outcome, drop column if exists last_call_at,
  drop column if exists appointment_place, drop column if exists appointment_at, drop column if exists next_call_note,
  drop column if exists next_call_at, drop column if exists contact_role, drop column if exists contact_name, drop column if exists segment;
