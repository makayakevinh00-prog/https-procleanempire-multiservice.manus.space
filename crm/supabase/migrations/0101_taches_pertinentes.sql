-- Tâches des agents (jarvis_tasks) : lien avec la facture/le devis concerné, fermeture automatique, expiration des informations, doublons.
-- NE S'EXÉCUTE PAS TOUT SEUL : à coller dans l'éditeur SQL de Supabase seulement après validation de Kevinh.
-- Compatible : ajouts uniquement (2 colonnes, 1 index, 3 fonctions, 1 déclencheur). Aucune ligne existante n'est modifiée par cette migration.
-- Retour arrière : 0101_down.sql.

alter table jarvis_tasks
  add column if not exists expires_at timestamptz,        -- tâche d'information : se ferme seule à cette date
  add column if not exists closed_reason text;            -- pourquoi elle a été fermée automatiquement
create index if not exists jarvis_tasks_entity_idx on jarvis_tasks (entity_type, entity_id) where status = 'todo' and entity_id is not null;

-- Retrouve la facture ou le devis cité dans un texte (« F2610-000061 », « F-2026-007 », « DEV-133 »).
create or replace function jarvis_find_entity(p_text text, out o_type text, out o_id uuid)
language plpgsql stable set search_path = public as $$
declare m text;
begin
  m := substring(coalesce(p_text, '') from '(F[0-9]{4}-[0-9]{6}|F-[0-9]{4}-[0-9]{3})');
  if m is not null then
    select id into o_id from invoices where number = m limit 1;
    if o_id is not null then o_type := 'invoice'; return; end if;
  end if;
  m := substring(coalesce(p_text, '') from '(DEV-[0-9]+)');
  if m is not null then
    select id into o_id from quotes where number = m limit 1;
    if o_id is not null then o_type := 'quote'; return; end if;
  end if;
end $$;

-- À chaque nouvelle tâche : (1) renseigne l'élément concerné et le lien quand le titre cite un numéro de facture ou de devis ;
-- (2) ignore la tâche si une tâche ouverte du même genre existe déjà sur ce même élément (ex. 4 « Appeler IDF Recyclage ») ;
-- (3) donne une durée de vie aux informations (« alerte », « à surveiller ») et aux tâches liées à une date passée.
create or replace function jarvis_tasks_prepare() returns trigger language plpgsql set search_path = public as $$
declare e record; stem text; d date; exp timestamptz;
begin
  if new.entity_id is null then
    select * into e from jarvis_find_entity(coalesce(new.title, '') || ' ' || coalesce(new.dedupe_key, ''));
    if e.o_id is not null then new.entity_type := e.o_type; new.entity_id := e.o_id; end if;
  end if;
  if new.entity_id is not null and new.href is null then
    new.href := case new.entity_type when 'invoice' then '/factures/' when 'quote' then '/devis/' when 'client' then '/clients/' end || new.entity_id::text;
  end if;
  -- Genre de la tâche = premier mot du titre, sans préfixe « Finance · » ni symbole : « Appeler », « Relancer », « Valider »…
  stem := lower(split_part(btrim(regexp_replace(regexp_replace(coalesce(new.title, ''), '^[^·]{0,30}·[[:space:]]*', ''), '^[^[:alpha:]]+', '')), ' ', 1));
  if new.status = 'todo' and new.entity_type in ('invoice', 'quote') and new.entity_id is not null and stem <> '' and exists (
    select 1 from jarvis_tasks t where t.status = 'todo' and t.entity_type = new.entity_type and t.entity_id = new.entity_id
      and lower(split_part(btrim(regexp_replace(regexp_replace(t.title, '^[^·]{0,30}·[[:space:]]*', ''), '^[^[:alpha:]]+', '')), ' ', 1)) = stem) then
    return null;   -- doublon : l'insertion est ignorée, sans erreur
  end if;
  if new.dedupe_key is null then
    new.dedupe_key := 'auto:' || md5(lower(regexp_replace(coalesce(new.title, ''), '[^[:alnum:]]+', ' ', 'g')));
    if exists (select 1 from jarvis_tasks t where t.agent_key = new.agent_key and t.dedupe_key = new.dedupe_key and t.status = 'todo') then return null; end if;
  end if;
  if new.expires_at is null then
    if coalesce(new.dedupe_key, '') ~* '^(alerte|alert|rythme)' or coalesce(new.title, '') ~* '(alerte|surveill|point dans|pour information)' then
      exp := now() + interval '14 days';
    end if;
    -- Date d'un événement dans la clé (« alerte:sarb:2026-11-14 », « brief:2026-12-07:… ») : inutile 2 jours après.
    if coalesce(new.dedupe_key, '') ~* '^(alerte|affectation|intervenant|journee|brief|ops|contenu|satisfaction|plan-objectifs)' then
      begin d := substring(new.dedupe_key from '([0-9]{4}-[0-9]{2}-[0-9]{2})')::date; exception when others then d := null; end;
      if d is not null then exp := least(coalesce(exp, 'infinity'::timestamptz), (d + 2)::timestamptz); end if;
    end if;
    new.expires_at := exp;
  end if;
  return new;
end $$;

drop trigger if exists jarvis_tasks_prepare on jarvis_tasks;
create trigger jarvis_tasks_prepare before insert on jarvis_tasks for each row execute function jarvis_tasks_prepare();

-- Tâches ouvertes dont la cause est réglée ou dont la date de péremption est passée (lecture seule : sert à la simulation).
create or replace function jarvis_tasks_to_close() returns table (task_id uuid, reason text)
language sql stable set search_path = public as $$
  select t.id, case
      when i.id is not null and i.status = 'paye' then 'Facture ' || i.number || ' payée.'
      when i.id is not null and i.status = 'annule' then 'Facture ' || i.number || ' annulée.'
      when q.id is not null and q.status in ('refuse', 'expire') then 'Devis ' || q.number || ' ' || case q.status when 'refuse' then 'refusé' else 'expiré' end || '.'
      when q.id is not null and q.status = 'accepte' and t.title ~* '(envoyer|trancher|relancer)' then 'Devis ' || q.number || ' accepté.'
      when it.id is not null and it.scheduled_date < (now() at time zone 'Europe/Paris')::date then 'Passage du ' || to_char(it.scheduled_date, 'DD/MM/YYYY') || ' passé.'
      when p.id is not null and p.match_status in ('rapproche', 'ignore') then 'Paiement rapproché.'
      when t.expires_at is not null and t.expires_at < now() then 'Information périmée (durée de vie dépassée).'
    end
  from jarvis_tasks t
  left join invoices i on t.entity_type = 'invoice' and i.id = t.entity_id
  left join quotes q on t.entity_type = 'quote' and q.id = t.entity_id
  left join interventions it on t.entity_type = 'intervention' and it.id = t.entity_id
  left join payments p on t.entity_type = 'payment' and p.id = t.entity_id
  where t.status = 'todo' and (
    (i.id is not null and i.status in ('paye', 'annule'))
    or (q.id is not null and (q.status in ('refuse', 'expire') or (q.status = 'accepte' and t.title ~* '(envoyer|trancher|relancer)')))
    or (it.id is not null and it.scheduled_date < (now() at time zone 'Europe/Paris')::date)
    or (p.id is not null and p.match_status in ('rapproche', 'ignore'))
    or (t.expires_at is not null and t.expires_at < now()));
$$;

-- Ferme ces tâches (statut « cancelled », raison conservée). Ne touche à aucune autre table. Appelée chaque jour par /api/cron/daily.
create or replace function jarvis_close_resolved_tasks() returns jsonb
language plpgsql set search_path = public as $$
declare n int;
begin
  if auth.uid() is not null and not is_owner() then raise exception 'ACCES_REFUSE'; end if;
  with c as (select task_id, reason from jarvis_tasks_to_close())
  update jarvis_tasks t set status = 'cancelled', done_at = now(), closed_reason = c.reason from c where t.id = c.task_id and t.status = 'todo';
  get diagnostics n = row_count;
  return jsonb_build_object('closed', n);
end $$;

-- Rattrapage des tâches déjà ouvertes (liens facture/devis) : fonction à lancer UNE fois à la main, après la simulation.
create or replace function jarvis_backfill_task_entities() returns jsonb
language plpgsql set search_path = public as $$
declare n int;
begin
  if auth.uid() is not null and not is_owner() then raise exception 'ACCES_REFUSE'; end if;
  with f as (select t.id, e.o_type, e.o_id from jarvis_tasks t, lateral jarvis_find_entity(t.title || ' ' || coalesce(t.dedupe_key, '')) e
             where t.status = 'todo' and t.entity_id is null and e.o_id is not null)
  update jarvis_tasks t set entity_type = f.o_type, entity_id = f.o_id,
    href = case f.o_type when 'invoice' then '/factures/' else '/devis/' end || f.o_id::text from f where t.id = f.id;
  get diagnostics n = row_count;
  return jsonb_build_object('linked', n);
end $$;

revoke execute on function jarvis_close_resolved_tasks(), jarvis_backfill_task_entities(), jarvis_tasks_to_close() from public, anon;
