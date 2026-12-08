-- 0109 — Dior répond aux nettoyeurs : réponse automatique dans la messagerie de l'application.
-- Ajoute un repère « bot » aux messages de la direction écrits par Dior, et une fonction protégée par le secret
-- d'automatisation (le serveur seul peut l'appeler) qui enregistre la réponse. Aucune autre donnée n'est touchée.

alter table team_messages add column if not exists bot boolean not null default false;

create or replace function automation_agent_bot_reply(p_secret text, p_token text, p_after uuid, p_body text) returns uuid
language plpgsql security definer set search_path = public as $$
declare a staff; last_row team_messages; v uuid;
begin
  perform automation_guard(p_secret);
  a := agent_by_token(p_token);
  if length(btrim(coalesce(p_body, ''))) < 1 or length(p_body) > 2000 then raise exception 'ARGUMENT: réponse vide ou trop longue'; end if;
  -- Un seul répondeur à la fois par agent : évite deux réponses si le nettoyeur appuie deux fois.
  perform pg_advisory_xact_lock(hashtext('dior:' || a.id::text));
  select * into last_row from team_messages where staff_id = a.id order by created_at desc, id desc limit 1;
  -- Dior ne répond qu'à un message de l'agent resté sans réponse (la direction a pu répondre entre-temps) : jamais de boucle.
  if last_row.id is null or last_row.from_owner or last_row.id is distinct from p_after then return null; end if;
  -- Plafond de sécurité : 40 réponses automatiques par heure et par agent.
  if (select count(*) from team_messages where staff_id = a.id and bot and created_at > now() - interval '1 hour') >= 40 then return null; end if;
  insert into team_messages(staff_id, from_owner, body, bot) values (a.id, true, btrim(p_body), true) returning id into v;
  return v;
end $$;
revoke all on function automation_agent_bot_reply(text, text, uuid, text) from public;
grant execute on function automation_agent_bot_reply(text, text, uuid, text) to anon, authenticated;
