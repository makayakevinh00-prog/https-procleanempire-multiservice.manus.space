-- 0115 — Une facture émise et un devis accepté ne changent plus.
-- Le suivi reste libre (envoi, paiement, relances, échéance, activité, contrat, facturation).

create or replace function invoices_freeze_guard() returns trigger language plpgsql as $$
begin
  if old.status <> 'brouillon' and (
       (new.client_id, new.number, new.subject, new.notes, new.issue_date, new.billing_month,
        new.total_ht, new.total_vat, new.total_ttc, new.validated_at, new.validated_by)
       is distinct from
       (old.client_id, old.number, old.subject, old.notes, old.issue_date, old.billing_month,
        old.total_ht, old.total_vat, old.total_ttc, old.validated_at, old.validated_by)
       or new.status = 'brouillon'
       or (old.status = 'annule' and new.status <> 'annule')) then
    raise exception 'FACTURE_VERROUILLEE: une facture émise ne se modifie pas, elle s''annule';
  end if;
  return new;
end $$;
drop trigger if exists invoices_freeze_guard_t on invoices;
create trigger invoices_freeze_guard_t before update on invoices
  for each row execute function invoices_freeze_guard();

-- security definer : la recherche d'une signature ne doit pas dépendre des droits de lecture de l'appelant.
create or replace function quotes_freeze_guard() returns trigger language plpgsql security definer set search_path = public as $$
declare signed boolean;
begin
  if old.status <> 'accepte' then return coalesce(new, old); end if;
  signed := exists (select 1 from signature_requests where quote_id = old.id and status = 'signe');
  if tg_op = 'DELETE' then
    if signed then raise exception 'DEVIS_SIGNE: un devis signé se conserve, il ne se supprime pas'; end if;
    return old;
  end if;
  if signed and new.status <> 'accepte' then
    raise exception 'DEVIS_SIGNE: un devis signé reste accepté ; pour changer, faites un nouveau devis';
  end if;
  if (new.client_id, new.number, new.subject, new.notes, new.issue_date, new.total_ht, new.total_vat, new.total_ttc)
     is distinct from
     (old.client_id, old.number, old.subject, old.notes, old.issue_date, old.total_ht, old.total_vat, old.total_ttc) then
    raise exception 'DEVIS_VERROUILLE: un devis accepté ne se modifie pas';
  end if;
  return new;
end $$;
drop trigger if exists quotes_freeze_guard_t on quotes;
create trigger quotes_freeze_guard_t before update or delete on quotes
  for each row execute function quotes_freeze_guard();

-- Lignes : quand le devis est supprimé, ses lignes partent avec lui (le devis n'existe déjà plus ici).
create or replace function quote_lines_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from quotes where id in (new.quote_id, old.quote_id) and status = 'accepte') then
    raise exception 'DEVIS_VERROUILLE: les lignes d''un devis accepté ne se modifient pas';
  end if;
  return coalesce(new, old);
end $$;
drop trigger if exists quote_lines_guard_t on quote_lines;
create trigger quote_lines_guard_t before insert or update or delete on quote_lines
  for each row execute function quote_lines_guard();
