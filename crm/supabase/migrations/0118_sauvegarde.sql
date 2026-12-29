-- 0118 — Copie de sauvegarde : lit toutes les tables du CRM en une seule fois (copie cohérente). Lecture seule.
-- Réservée à la clé de service. Le contenu est rendu en texte pour ne perdre aucun chiffre.
-- p_photos = false : tout sauf les images et les codes de connexion temporaires ; true : les images seulement.
create or replace function backup_export(p_photos boolean default false) returns jsonb
language plpgsql stable security invoker set search_path = public as $$
declare
  images constant text[] := array['mission_photos', 'cleaning_job_photos', 'listing_ref_photos', 'site_media'];
  exclues constant text[] := array['login_codes', 'oauth_codes'];
  t text; rows jsonb; tables jsonb := '{}'; lignes jsonb := '{}';
begin
  for t in select tablename::text from pg_tables where schemaname = 'public' order by 1 loop
    continue when t = any (exclues) or (t = any (images)) is distinct from p_photos;
    execute format('select coalesce(jsonb_agg(to_jsonb(x) - ''automation_secret''), ''[]''::jsonb) from public.%I x', t) into rows;
    tables := tables || jsonb_build_object(t, rows);
    lignes := lignes || jsonb_build_object(t, jsonb_array_length(rows));
  end loop;
  return jsonb_build_object('lignes', lignes, 'contenu', tables::text);
end $$;
revoke all on function backup_export(boolean) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then grant execute on function backup_export(boolean) to service_role; end if;
end $$;
