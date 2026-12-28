update team_members set role = 'autre' where role in ('assistante', 'conciergerie', 'nettoyage');
alter table team_members drop constraint if exists team_members_role_check;
alter table team_members add constraint team_members_role_check check (role in ('rh', 'commercial', 'alternant', 'stagiaire', 'autre'));
