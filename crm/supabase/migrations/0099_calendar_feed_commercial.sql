-- Flux calendrier : les rendez-vous et rappels commerciaux (prospects ET clients) rejoignent l'abonnement Outlook existant.
-- Même lien secret que les missions. Aucun montant ; les contacts réservés sont masqués (nom, lieu, téléphone, note).
create or replace function calendar_feed_commercial(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if p_token is null or length(p_token) < 32
     or not exists (select 1 from calendar_feed where token_hash = encode(sha256(convert_to(p_token, 'utf8')), 'hex')) then
    raise exception 'ACCES_REFUSE: lien invalide ou révoqué.';
  end if;
  return (select coalesce(jsonb_agg(t.e order by t.e->>'at'), '[]'::jsonb) from (
    select jsonb_build_object('id', c.id, 'kind', 'rdv', 'client', case when c.is_reserved then null else c.name end,
      'at', c.appointment_at, 'place', case when c.is_reserved then null else c.appointment_place end,
      'note', null, 'phone', case when c.is_reserved then null else c.phone end, 'updated_at', c.updated_at) as e
    from clients c
    where c.appointment_at between now() - interval '7 days' and now() + interval '180 days' and c.status <> 'inactif'
    union all
    select jsonb_build_object('id', c.id, 'kind', 'rappel', 'client', case when c.is_reserved then null else c.name end,
      'at', c.next_call_at, 'place', null,
      'note', case when c.is_reserved then null else c.next_call_note end, 'phone', case when c.is_reserved then null else c.phone end, 'updated_at', c.updated_at) as e
    from clients c
    where c.next_call_at between now() - interval '1 day' and now() + interval '180 days' and c.status <> 'inactif'
      and coalesce(c.last_call_outcome, '') not in ('pas_interesse', 'faux_numero')
  ) t);
end $$;
revoke all on function calendar_feed_commercial(text) from public;
grant execute on function calendar_feed_commercial(text) to anon, authenticated;
