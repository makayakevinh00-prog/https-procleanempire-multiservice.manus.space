-- Retour arrière de 0117 : efface uniquement la TVA saisie ; les dépenses restent.
alter table supplier_payments drop column if exists vat_amount;
