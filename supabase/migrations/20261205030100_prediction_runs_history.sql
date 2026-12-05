-- Persist user-requested forecast analyses for later accuracy review.
-- No existing user, wallet, or transaction data is changed.

create table if not exists public.prediction_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  domain text not null check (domain in ('Météo', 'Sport')),
  question text not null check (char_length(question) between 1 and 120),
  source_data jsonb not null default '{}'::jsonb,
  prediction_text text not null,
  citations jsonb not null default '[]'::jsonb,
  actual_outcome jsonb,
  evaluated_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.prediction_runs enable row level security;
revoke all on table public.prediction_runs from public, anon, authenticated;
grant select on table public.prediction_runs to authenticated;

drop policy if exists "Users read own prediction runs" on public.prediction_runs;
create policy "Users read own prediction runs"
on public.prediction_runs
for select
to authenticated
using (user_id = (select auth.uid()));
