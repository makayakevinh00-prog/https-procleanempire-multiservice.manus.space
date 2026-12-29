-- Retour arrière de la 0116. Les passages déjà libérés le restent (aucune donnée effacée hors la trace).
drop trigger if exists invoices_release_visits_t on invoices;
drop function if exists invoices_release_visits();
drop function if exists update_quote(uuid, text, text, date, jsonb);
drop trigger if exists contracts_signed_guard_t on contracts;
drop function if exists contracts_signed_guard();
alter table interventions drop column if exists released_invoice_id;
