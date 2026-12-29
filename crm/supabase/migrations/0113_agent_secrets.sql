-- 0113 — Assistant à accès complet : plus aucun secret ni droit d'accès à sa portée.
-- Le métier (clients, devis, contrats, missions, factures) reste lisible et modifiable comme avant.
--  * fermées : secrets, mots de passe, codes, jetons et clés de notification ;
--  * réglages de l'entreprise : modifiables (sauf colonnes protégées), jamais créés ni supprimés ;
--  * lecture seule : équipe, accès partenaires, demandes de signature, journaux ;
--  * colonnes de jetons et d'empreintes : invisibles, non filtrables, non modifiables, retirées aussi des journaux ;
--  * IBAN, BIC, adresse du patron et rattachement de compte : lisibles, jamais modifiables.
-- Retour arrière : 0113_down.sql.

-- Nom de colonne ou de clé JSON qui porte un secret.
create or replace function agent_secret_name(p_name text) returns boolean language sql immutable as $$
  select lower(p_name) ~ '(token|secret|password|pass_hash|code_hash|private_key|key_hash|p256dh)'
$$;

create or replace function agent_table_ok(p_table text, p_write boolean) returns boolean language sql stable set search_path = public as $$
  select p_table is not null
    and exists (select 1 from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and relname = p_table)
    and p_table not in ('accountants', 'agent_connectors', 'oauth_clients', 'oauth_codes', 'app_secrets', 'vapid_keys',
                        'login_passwords', 'login_codes', 'access_tokens', 'calendar_feed', 'concierge_feed_links', 'cleaner_push')
    and (not p_write or p_table not in ('audit_log', 'change_log', 'email_log', 'counters', 'agent_presence',
                                        'team_members', 'partner_access', 'signature_requests'))
$$;

create or replace function agent_col_ok(p_table text, p_col text) returns boolean language sql stable set search_path = public as $$
  select exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = p_table and column_name = p_col)
    and not agent_secret_name(p_col)
    and not (p_table = 'external_calendars' and p_col = 'url')   -- adresse privée d'un agenda : elle vaut un mot de passe
$$;

-- Filtrer ou trier : en plus, jamais dans le détail d'un journal (sinon on devine une valeur masquée).
create or replace function agent_col_searchable(p_table text, p_col text) returns boolean language sql stable set search_path = public as $$
  select agent_col_ok(p_table, p_col)
    and (p_table, p_col) not in (('change_log', 'changes'), ('audit_log', 'details'))
$$;

create or replace function agent_col_writable(p_col text) returns boolean language sql immutable as $$
  select p_col not in ('iban', 'company_iban', 'company_bic', 'owner_email', 'user_id')
$$;

-- Retire les secrets d'une réponse, à toute profondeur.
create or replace function agent_redact(p_table text, p_value jsonb) returns jsonb language plpgsql immutable set search_path = public as $$
begin
  if jsonb_typeof(p_value) = 'object' then
    return (select coalesce(jsonb_object_agg(e.key, agent_redact(p_table, e.value)), '{}'::jsonb) from jsonb_each(p_value) e
             where not agent_secret_name(e.key) and not (p_table = 'external_calendars' and e.key = 'url'));
  elsif jsonb_typeof(p_value) = 'array' then
    return (select coalesce(jsonb_agg(agent_redact(p_table, a.value) order by a.ord), '[]'::jsonb) from jsonb_array_elements(p_value) with ordinality a(value, ord));
  end if;
  return p_value;
end $$;

create or replace function agent_where(p_table text, p_filters jsonb, p_alias text) returns text language plpgsql stable set search_path = public as $$
declare k text; v jsonb; parts text[] := '{}'; o text; ops jsonb := '{"gt":">","gte":">=","lt":"<","lte":"<=","neq":"<>"}';
begin
  if p_filters is null or p_filters = 'null'::jsonb then return ''; end if;
  if jsonb_typeof(p_filters) <> 'object' then raise exception 'ARGUMENT: filters doit être un objet'; end if;
  for k, v in select * from jsonb_each(p_filters) loop
    if not agent_col_searchable(p_table, k) then raise exception 'ARGUMENT: colonne inconnue « % » dans %', k, p_table; end if;
    if jsonb_typeof(v) = 'null' then parts := parts || format('%I.%I is null', p_alias, k);
    elsif jsonb_typeof(v) = 'object' then
      if v ? 'ilike' then parts := parts || format('%I.%I::text ilike %L', p_alias, k, v->>'ilike');
      else
        o := (select key from jsonb_each_text(v) limit 1);
        if o is null or not ops ? o then raise exception 'ARGUMENT: opérateur inconnu pour « % » (ilike, gt, gte, lt, lte, neq)', k; end if;
        parts := parts || format('%I.%I %s %L', p_alias, k, ops->>o, v->>o);
      end if;
    elsif jsonb_typeof(v) in ('string', 'number', 'boolean') then parts := parts || format('%I.%I = %L', p_alias, k, v #>> '{}');
    else raise exception 'ARGUMENT: valeur invalide pour « % »', k;
    end if;
  end loop;
  return case when cardinality(parts) = 0 then '' else 'where ' || array_to_string(parts, ' and ') end;
end $$;

create or replace function agent_admin_api(p_token text, p_op text, p_args jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  c record; t text := p_args->>'table'; w text; ord text := ''; v jsonb; vals jsonb; act text; n int; k text; cols text; sets text;
  lim int := least(greatest(coalesce((p_args->>'limit')::int, 50), 1), 200); off int := greatest(coalesce((p_args->>'offset')::int, 0), 0);
  v_id uuid;
begin
  c := agent_connector_by_token(p_token);
  if not c.full_access then raise exception 'ACCES_REFUSE: ce lien n''a pas l''accès complet.'; end if;

  if p_op = 'db_schema' then
    return (select coalesce(jsonb_agg(jsonb_build_object('table', cl.relname, 'colonnes', (
        select jsonb_agg(jsonb_build_object('nom', a.column_name, 'type', a.data_type, 'obligatoire', a.is_nullable = 'NO' and a.column_default is null) order by a.ordinal_position)
        from information_schema.columns a where a.table_schema = 'public' and a.table_name = cl.relname and agent_col_ok(cl.relname, a.column_name)), 'ecriture', agent_table_ok(cl.relname, true)) order by cl.relname), '[]'::jsonb)
      from pg_class cl where cl.relnamespace = 'public'::regnamespace and cl.relkind = 'r' and agent_table_ok(cl.relname, false));
  end if;

  if not agent_table_ok(t, p_op = 'db_write') then raise exception 'TABLE_INTERDITE: « % » est inconnue ou protégée.', coalesce(t, ''); end if;

  if p_op = 'db_read' then
    w := agent_where(t, p_args->'filters', 'r');
    if p_args->>'order' is not null then
      if not agent_col_searchable(t, p_args->>'order') then raise exception 'ARGUMENT: colonne de tri inconnue'; end if;
      ord := format('order by r.%I %s', p_args->>'order', case when lower(p_args->>'direction') = 'desc' then 'desc' else 'asc' end);
    end if;
    execute format('select count(*) from public.%I r %s', t, w) into n;
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from (select r.* from public.%I r %s %s limit %s offset %s) x', t, w, ord, lim, off) into v;
    return jsonb_build_object('table', t, 'total', n, 'lignes', agent_redact(t, v));

  elsif p_op = 'db_write' then
    act := p_args->>'action';
    if act not in ('insert', 'update', 'delete') then raise exception 'ARGUMENT: action = insert, update ou delete'; end if;
    if t = 'app_settings' and act <> 'update' then raise exception 'TABLE_INTERDITE: les réglages se modifient, ils ne se créent ni ne se suppriment.'; end if;
    vals := p_args->'values';
    if act in ('insert', 'update') then
      if vals is null or jsonb_typeof(vals) <> 'object' or vals = '{}'::jsonb then raise exception 'ARGUMENT: values (objet non vide) requis'; end if;
      for k in select jsonb_object_keys(vals) loop
        if not agent_col_ok(t, k) then raise exception 'ARGUMENT: colonne inconnue « % » dans %', k, t; end if;
        if not agent_col_writable(k) then raise exception 'ARGUMENT: la colonne « % » est protégée en écriture', k; end if;
      end loop;
      select string_agg(format('%I', key), ', '), string_agg(format('%I = s.%I', key, key), ', ') into cols, sets from jsonb_object_keys(vals) as key;
    end if;
    if act in ('update', 'delete') then
      if p_args->'filters' is null or jsonb_typeof(p_args->'filters') <> 'object' or p_args->'filters' = '{}'::jsonb then raise exception 'ARGUMENT: filters requis pour modifier ou supprimer'; end if;
      w := agent_where(t, p_args->'filters', 'r');
    end if;

    if act = 'insert' then
      execute format('with i as (insert into public.%I as r (%s) select %s from jsonb_populate_record(null::public.%I, %L::jsonb) returning to_jsonb(r) j) select coalesce(jsonb_agg(j), ''[]''::jsonb) from i', t, cols, cols, t, vals::text) into v;
    elsif act = 'update' then
      execute format('with u as (update public.%I as r set %s from jsonb_populate_record(null::public.%I, %L::jsonb) as s %s returning to_jsonb(r) j) select coalesce(jsonb_agg(j), ''[]''::jsonb) from u',
        t, sets, t, vals::text, w) into v;
    else
      execute format('with d as (delete from public.%I as r %s returning to_jsonb(r) j) select coalesce(jsonb_agg(j), ''[]''::jsonb) from d', t, w) into v;
    end if;
    n := jsonb_array_length(v);
    if n > 50 then raise exception 'TROP_DE_LIGNES: % lignes concernées (50 au plus) : affinez les filtres, rien n''a été fait.', n; end if;
    begin v_id := (v->0->>'id')::uuid; exception when others then v_id := gen_random_uuid(); end;
    perform log_audit('agent.ecriture', t, coalesce(v_id, gen_random_uuid()),
      jsonb_build_object('agent', c.agent_key, 'action', act, 'lignes', n, 'valeurs', left(coalesce(vals::text, ''), 2000), 'filtres', p_args->'filters'));
    return jsonb_build_object('table', t, 'action', act, 'lignes', n, 'resultat', agent_redact(t, v));

  else
    raise exception 'OPERATION_INCONNUE: %', p_op;
  end if;
end $$;

revoke all on function agent_admin_api(text, text, jsonb) from public;
grant execute on function agent_admin_api(text, text, jsonb) to anon, authenticated;
revoke execute on function agent_table_ok(text, boolean), agent_col_ok(text, text), agent_where(text, jsonb, text),
  agent_secret_name(text), agent_col_searchable(text, text), agent_col_writable(text), agent_redact(text, jsonb) from public, anon, authenticated;
