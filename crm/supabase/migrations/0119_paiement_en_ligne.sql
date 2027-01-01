-- 0119 — Paiement en ligne des factures par le client (carte, prélèvement… selon les moyens activés chez Stripe).
-- Éteint par défaut : rien ne change tant que le patron ne l'active pas dans Paramètres. Aucune donnée existante n'est modifiée.
alter table app_settings add column if not exists online_payment_enabled boolean not null default false;

-- Un encaissement Stripe ne peut exister qu'une fois, même si Stripe répète sa notification.
create unique index if not exists payments_stripe_reference_key on payments (reference) where source = 'stripe';

-- Enregistre un paiement en ligne et le rattache à sa facture, en une seule opération (tout ou rien).
-- Rattachement automatique seulement si tout concorde ; sinon le paiement reste « à rapprocher » et le patron décide.
create or replace function record_online_payment(p_invoice_id uuid, p_intent text, p_amount numeric) returns text
language plpgsql security definer set search_path = public as $$
declare inv invoices; cl clients; pay_id uuid; ok boolean;
begin
  if coalesce(p_intent, '') = '' or p_amount is null or p_amount <= 0 then raise exception 'PAIEMENT_INVALIDE'; end if;
  select * into inv from invoices where id = p_invoice_id for update;
  if not found then raise exception 'FACTURE_INTROUVABLE'; end if;
  select * into cl from clients where id = inv.client_id;
  insert into payments (source, amount, received_at, counterparty, label, reference)
    values ('stripe', p_amount, now(), cl.name, 'Paiement en ligne · ' || coalesce(inv.number, ''), p_intent)
    on conflict (reference) where source = 'stripe' do nothing returning id into pay_id;
  if pay_id is null then return 'deja'; end if;
  ok := inv.status in ('envoye', 'en_retard') and not cl.is_reserved and p_amount <= inv.total_ttc - inv.paid_amount + 0.005;
  if ok then perform reconcile_payment(pay_id, inv.id, false);
  elsif inv.status in ('envoye', 'en_retard') then update payments set match_status = 'propose', suggested_invoice_id = inv.id where id = pay_id;
  end if;
  update invoices set stripe_payment_intent_id = p_intent, sepa_status = null, sepa_failure = null where id = inv.id;
  return case when ok then 'rapproche' else 'a_verifier' end;
end $$;
revoke execute on function record_online_payment(uuid, text, numeric) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function record_online_payment(uuid, text, numeric) to service_role;
  end if;
end $$;
