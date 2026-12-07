drop trigger if exists jarvis_tasks_prepare on jarvis_tasks;
drop function if exists jarvis_tasks_prepare();
drop function if exists jarvis_close_resolved_tasks();
drop function if exists jarvis_backfill_task_entities();
drop function if exists jarvis_tasks_to_close();
drop function if exists jarvis_find_entity(text);
drop index if exists jarvis_tasks_entity_idx;
alter table jarvis_tasks drop column if exists closed_reason, drop column if exists expires_at;
