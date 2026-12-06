create table if not exists public.owner_device_enrollment_challenges (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null,
 actor_user_id uuid not null references auth.users(id) on delete cascade,
 slot text not null check(slot in ('iphone-se','iphone-13')),
 purpose text not null check(purpose in ('enroll','heartbeat')), device_id uuid,
 nonce text not null unique, created_at timestamptz not null default now(),
 expires_at timestamptz not null, consumed_at timestamptz,
 check(expires_at > created_at)
);
create index if not exists owner_device_challenges_owner_idx on public.owner_device_enrollment_challenges(owner_id,created_at desc);
create table if not exists public.owner_enrolled_devices (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null,
 actor_user_id uuid not null references auth.users(id) on delete cascade,
 slot text not null check(slot in ('iphone-se','iphone-13')),
 public_jwk jsonb not null, key_fingerprint text not null,
 app_version text, user_agent_hint text,
 status text not null default 'ENROLLED' check(status in ('ENROLLED','HEALTHY','STALE','REVOKED')),
 created_at timestamptz not null default now(), last_seen_at timestamptz, revoked_at timestamptz,
 unique(owner_id,key_fingerprint)
);
create unique index if not exists owner_enrolled_devices_active_slot_idx on public.owner_enrolled_devices(owner_id,slot) where status <> 'REVOKED';
create index if not exists owner_enrolled_devices_owner_idx on public.owner_enrolled_devices(owner_id,created_at desc);
alter table public.owner_device_enrollment_challenges enable row level security;
alter table public.owner_enrolled_devices enable row level security;
revoke all on public.owner_device_enrollment_challenges from anon,authenticated;
revoke all on public.owner_enrolled_devices from anon,authenticated;
grant all on public.owner_device_enrollment_challenges to service_role;
grant all on public.owner_enrolled_devices to service_role;
