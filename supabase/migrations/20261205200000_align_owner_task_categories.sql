-- Align the persistent task category constraint with the signed OWNER scheduler allowlist.
-- Branch-only review: do not apply until the four pending migrations and remote history are reconciled.
-- Existing category values remain valid; this only admits the scheduler's documented categories.
begin;

alter table public.owner_agent_tasks
  drop constraint if exists owner_agent_tasks_category_check;

alter table public.owner_agent_tasks
  add constraint owner_agent_tasks_category_check
  check (category in (
    'CONTENU',
    'APPARENCE',
    'ERREUR',
    'FONCTIONNALITE',
    'GENERAL',
    'AUDIT',
    'MAINTENANCE',
    'ARCHITECTURE',
    'SECURITE',
    'QUALITE',
    'DEVOPS'
  ));

commit;
