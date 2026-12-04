-- 0101 — Suppression immédiate du compte nettoyeur depuis l'application (exigée par Apple, guideline 5.1.1(v)).
-- Le lien privé est révoqué tout de suite, les données personnelles sont effacées. La ligne reste, anonymisée, car les factures et virements
-- déjà faits doivent être conservés par la loi (la table des paiements y est rattachée).
create or replace function cleaner_delete_account(p_token text) returns jsonb language plpgsql security definer set search_path = public as $$
declare c cleaners;
begin
  c := cleaner_by_token(p_token);
  -- Ménages acceptés mais pas encore faits : ils repartent dans la liste des ménages ouverts.
  update cleaning_jobs set status = 'ouverte', cleaner_id = null, accepted_at = null where cleaner_id = c.id and status = 'acceptee';
  delete from cleaner_push where cleaner_id = c.id;
  delete from cleaner_favorites where cleaner_id = c.id;
  delete from cleaning_offers where cleaner_id = c.id;
  update cleaners set
    full_name = 'Compte supprimé', email = 'supprime-' || id || '@invalid.local', phone = null, siret = null, iban = null,
    address_line = null, postal_code = null, city = null, lat = null, lng = null, last_lat = null, last_lng = null, last_seen_at = null,
    departments = '{}', avatar = null, online = false, notify_email = false,
    status = 'suspendu', token_hash = null, token_set_at = null,
    note = trim(both E'\n' from coalesce(note, '') || E'\nCOMPTE SUPPRIMÉ par le nettoyeur le ' || to_char(now() at time zone 'Europe/Paris', 'DD/MM/YYYY'))
  where id = c.id;
  return jsonb_build_object('name', c.full_name, 'email', c.email);
end $$;
revoke all on function cleaner_delete_account(text) from public;
grant execute on function cleaner_delete_account(text) to anon, authenticated;
