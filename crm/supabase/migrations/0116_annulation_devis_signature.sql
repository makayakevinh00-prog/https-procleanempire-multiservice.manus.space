-- 0116 — Trois trous comblés : annuler une facture libère ses passages, un devis se modifie en une seule opération,
-- un contrat signé se conserve avec sa preuve.

-- 1. Passages d'une facture annulée : de nouveau facturables, avec la trace de l'ancienne facture pour les signaler.
alter table interventions add column if not exists released_invoice_id uuid references invoices(id) on delete set null;

create or replace function invoices_release_visits() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update interventions set released_invoice_id = new.id, invoice_id = null where invoice_id = new.id;
  return new;
end $$;
drop trigger if exists invoices_release_visits_t on invoices;
create trigger invoices_release_visits_t after update of status on invoices
  for each row when (new.status = 'annule' and old.status <> 'annule') execute function invoices_release_visits();

-- 2. Objet, notes, validité et lignes d'un devis : tout passe ou rien ne change. Droits de l'appelant (pas de security definer).
create or replace function update_quote(p_id uuid, p_subject text, p_notes text, p_valid_until date, p_lines jsonb)
returns void language plpgsql set search_path = public as $$
begin
  if coalesce(jsonb_array_length(p_lines), 0) = 0 then raise exception 'DEVIS_SANS_LIGNE: ajoutez au moins une ligne'; end if;
  update quotes set subject = p_subject, notes = p_notes, valid_until = p_valid_until where id = p_id;
  if not found then raise exception 'DEVIS_INTROUVABLE: devis introuvable'; end if;
  delete from quote_lines where quote_id = p_id;
  insert into quote_lines(quote_id, position, description, quantity, unit_price_ht, vat_rate)
  select p_id, t.n - 1, t.l ->> 'description', (t.l ->> 'quantity')::numeric, (t.l ->> 'unit_price_ht')::numeric, (t.l ->> 'vat_rate')::numeric
    from jsonb_array_elements(p_lines) with ordinality as t(l, n);
end $$;
revoke all on function update_quote(uuid, text, text, date, jsonb) from public, anon;
grant execute on function update_quote(uuid, text, text, date, jsonb) to authenticated;

-- 3. Contrat signé : ni supprimé directement, ni emporté avec son client.
create or replace function contracts_signed_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from signature_requests where contract_id = old.id and status = 'signe') then
    raise exception 'CONTRAT_SIGNE: un contrat signé se conserve avec sa preuve ; résiliez-le au lieu de le supprimer';
  end if;
  return old;
end $$;
drop trigger if exists contracts_signed_guard_t on contracts;
create trigger contracts_signed_guard_t before delete on contracts
  for each row execute function contracts_signed_guard();
