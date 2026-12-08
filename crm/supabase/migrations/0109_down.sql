-- Annule 0109 : retire la fonction de réponse automatique et le repère « bot ». Les messages déjà écrits restent dans la conversation.
drop function if exists automation_agent_bot_reply(text, text, uuid, text);
alter table team_messages drop column if exists bot;
