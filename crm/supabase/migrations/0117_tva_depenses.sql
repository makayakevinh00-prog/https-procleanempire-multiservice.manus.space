-- 0117 — TVA saisie sur une dépense fournisseur (facultative). Rien n'est recalculé sur l'existant.
alter table supplier_payments add column if not exists vat_amount numeric(12,2)
  check (vat_amount is null or (vat_amount >= 0 and vat_amount <= amount));
