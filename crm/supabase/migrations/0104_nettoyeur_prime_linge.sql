-- 0104 — Montant de la prime de lavage des draps, lisible par le nettoyeur AVANT de l'ajouter (il ne voyait que « ajouté à votre paie »).
create or replace function cleaner_linen_prime(p_token text) returns numeric language plpgsql stable security definer set search_path = public as $$
declare c cleaners; v numeric;
begin
  c := cleaner_by_token(p_token);
  select linen_bonus into v from marketplace_settings limit 1;
  return coalesce(v, 0);
end $$;
revoke all on function cleaner_linen_prime(text) from public;
grant execute on function cleaner_linen_prime(text) to anon, authenticated;
