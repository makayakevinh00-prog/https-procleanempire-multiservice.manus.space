-- 0114 — Facturation sans passage perdu : on charge TOUT ce qui n'est pas facturé depuis le démarrage de la facturation
-- automatique (et non le seul mois demandé), les clients ayant déjà une facture manuelle ce mois, et si le mois a déjà des factures.
create or replace function automation_month_data(p_secret text, p_month text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m_start date; m_end date; from_day date;
begin
  perform automation_guard(p_secret);
  m_start := (p_month || '-01')::date;
  m_end := (m_start + interval '1 month' - interval '1 day')::date;
  select least(m_start, coalesce((auto_invoicing_start_month || '-01')::date, m_start)) into from_day from app_settings where id;
  return jsonb_build_object(
    'settings', (select to_jsonb(s) - 'automation_secret' from app_settings s where id),
    'clients', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'email', email,
                 'is_reserved', is_reserved, 'auto_send_invoices', auto_send_invoices, 'status', status)), '[]'::jsonb) from clients),
    'contracts', (select coalesce(jsonb_agg(to_jsonb(k)), '[]'::jsonb) from contracts k),
    'interventions', (select coalesce(jsonb_agg(to_jsonb(i)), '[]'::jsonb) from interventions i
                      where i.scheduled_date between coalesce(from_day, m_start) and m_end and i.invoice_id is null),
    'invoiced_clients', (select coalesce(jsonb_agg(distinct client_id), '[]'::jsonb) from invoices
                         where billing_month = p_month and status <> 'annule'),
    'draft_clients', (select coalesce(jsonb_agg(distinct client_id), '[]'::jsonb) from invoices
                      where billing_month = p_month and status = 'brouillon'),
    'manual_invoice_clients', (select coalesce(jsonb_agg(distinct client_id), '[]'::jsonb) from invoices
                               where billing_month is null and status <> 'annule' and issue_date between m_start and m_end),
    'month_has_invoices', (select exists (select 1 from invoices where billing_month = p_month)));
end $$;
