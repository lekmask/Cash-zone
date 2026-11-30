create table if not exists public.owner_agent_tasks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  prompt text not null,
  category text not null
    check (category in ('CONTENU','APPARENCE','ERREUR','FONCTIONNALITE','GENERAL')),
  status text not null default 'REQUESTED'
    check (status in ('REQUESTED','PROCESSING','COMPLETED','CANCELLED','FAILED')),
  result text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.owner_agent_tasks enable row level security;

create policy "owner manage agent tasks" on public.owner_agent_tasks
for all using (
  public.is_owner()
  and owner_id=auth.uid()
)
with check (
  public.is_owner()
  and owner_id=auth.uid()
);
