-- Trois profils de départ en plus : assistante, responsable conciergerie, responsable nettoyage.
-- Les droits restent ceux cochés section par section (perms) ; seul le nom du rôle change.
do $$ begin
  if to_regclass('public.team_members') is null then return; end if;
  alter table team_members drop constraint if exists team_members_role_check;
  alter table team_members add constraint team_members_role_check
    check (role in ('assistante', 'conciergerie', 'nettoyage', 'rh', 'commercial', 'alternant', 'stagiaire', 'autre'));
end $$;
