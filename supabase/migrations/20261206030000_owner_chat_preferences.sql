-- Persist OWNER chat presentation preferences across browsers and devices.
-- This is additive; existing conversations and messages are left untouched.
-- Access is mediated exclusively by owner-agent-command after OWNER + AAL2 checks.
create table if not exists public.owner_chat_preferences (
  owner_id uuid primary key,
  response_style text not null default 'balanced'
    check (response_style in ('concise', 'balanced', 'detailed')),
  prompt_mode text not null default 'general'
    check (prompt_mode in ('general', 'audit', 'implementation')),
  thread_depth text not null default 'recent'
    check (thread_depth in ('recent', 'extended')),
  updated_by uuid,
  updated_at timestamptz not null default now()
);

alter table public.owner_chat_preferences enable row level security;
revoke all on table public.owner_chat_preferences from anon, authenticated;
grant all on table public.owner_chat_preferences to service_role;

comment on table public.owner_chat_preferences is
  'OWNER-only chat presentation preferences. Accessed through the AAL2-protected owner-agent-command Edge Function.';
