-- CASH ZONE: additive multi-protocol storage metadata.
-- This migration changes repository source only when committed; it is NOT applied here.
-- Blomp S3 remains the only operational adapter. SFTP/FTPS rows are metadata-only
-- until their independently reviewed adapters and OWNER workflows are implemented.

begin;

alter table public.memory_storage_accounts
  add column if not exists protocol text not null default 's3',
  add column if not exists port integer,
  add column if not exists remote_root text,
  add column if not exists host_key_fingerprint text,
  add column if not exists capabilities jsonb not null default '{}'::jsonb;

-- Existing Blomp accounts retain their exact provider, endpoint, bucket and region.
alter table public.memory_storage_accounts
  alter column bucket drop not null,
  alter column region drop not null;

alter table public.memory_storage_accounts
  drop constraint if exists memory_storage_accounts_provider_check,
  drop constraint if exists memory_storage_accounts_endpoint_check,
  drop constraint if exists memory_storage_accounts_region_check,
  drop constraint if exists memory_storage_accounts_protocol_provider_check,
  drop constraint if exists memory_storage_accounts_port_check,
  drop constraint if exists memory_storage_accounts_remote_root_check,
  drop constraint if exists memory_storage_accounts_host_key_fingerprint_check,
  drop constraint if exists memory_storage_accounts_capabilities_check;

alter table public.memory_storage_accounts
  add constraint memory_storage_accounts_provider_check
    check (provider in ('blomp_s3','sftp','ftps')),
  add constraint memory_storage_accounts_port_check
    check (port is null or port between 1 and 65535),
  add constraint memory_storage_accounts_remote_root_check
    check (
      remote_root is null
      or (
        remote_root like '/%'
        and remote_root !~ '//'
        and remote_root ~ '^(/[A-Za-z0-9_-]+)+
      )
    ),
  add constraint memory_storage_accounts_host_key_fingerprint_check
    check (
      host_key_fingerprint is null
      or host_key_fingerprint ~ '^SHA256:[A-Za-z0-9+/]{43}$'
    ),
  add constraint memory_storage_accounts_capabilities_check
    check (jsonb_typeof(capabilities) = 'object'),
  add constraint memory_storage_accounts_protocol_provider_check
    check (
      (
        provider = 'blomp_s3'
        and protocol = 's3'
        and endpoint = 'https://storage.blomp.com'
        and bucket is not null
        and bucket ~ '^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$'
        and region = 'us-east-1'
        and port is null
        and remote_root is null
        and host_key_fingerprint is null
      )
      or
      (
        provider = 'sftp'
        and protocol = 'sftp'
        and endpoint ~ '^sftp://[A-Za-z0-9.-]+(:[0-9]{1,5})?$'
        and bucket is null
        and region is null
        and port is not null
        and port between 1 and 65535
        and remote_root is not null
        and remote_root like '/%'
        and remote_root !~ '//'
        and remote_root !~ '(^|/)\\.\\.?(/|$)'
        and host_key_fingerprint is not null
        and host_key_fingerprint ~ '^SHA256:[A-Za-z0-9+/]{43}$'
      )
      or
      (
        provider = 'ftps'
        and protocol = 'ftps'
        and endpoint ~ '^ftps://[A-Za-z0-9.-]+(:[0-9]{1,5})?$'
        and bucket is null
        and region is null
        and port is not null
        and port in (21, 990)
        and remote_root is not null
        and remote_root like '/%'
        and remote_root !~ '//'
        and remote_root !~ '(^|/)\\.\\.?(/|$)'
        and host_key_fingerprint is null
      )
    );

alter table public.memory_storage_objects
  drop constraint if exists memory_storage_objects_provider_check;
alter table public.memory_storage_objects
  add constraint memory_storage_objects_provider_check
    check (provider in ('blomp_s3','sftp','ftps'));

alter table public.memory_storage_audit
  drop constraint if exists memory_storage_audit_provider_check;
alter table public.memory_storage_audit
  add constraint memory_storage_audit_provider_check
    check (provider in ('blomp_s3','sftp','ftps'));

-- Keep these registries private: service_role is the only supported DB access path.
alter table public.memory_storage_accounts enable row level security;
alter table public.memory_storage_objects enable row level security;
alter table public.memory_storage_audit enable row level security;
revoke all on table public.memory_storage_accounts from public, anon, authenticated;
revoke all on table public.memory_storage_objects from public, anon, authenticated;
revoke all on table public.memory_storage_audit from public, anon, authenticated;
grant all on table public.memory_storage_accounts to service_role;
grant all on table public.memory_storage_objects to service_role;
grant all on table public.memory_storage_audit to service_role;

commit;

      )
    ),
  add constraint memory_storage_accounts_host_key_fingerprint_check
    check (
      host_key_fingerprint is null
      or host_key_fingerprint ~ '^SHA256:[A-Za-z0-9+/]{43}$'
    ),
  add constraint memory_storage_accounts_capabilities_check
    check (jsonb_typeof(capabilities) = 'object'),
  add constraint memory_storage_accounts_protocol_provider_check
    check (
      (
        provider = 'blomp_s3'
        and protocol = 's3'
        and endpoint = 'https://storage.blomp.com'
        and bucket is not null
        and bucket ~ '^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$'
        and region = 'us-east-1'
        and port is null
        and remote_root is null
        and host_key_fingerprint is null
      )
      or
      (
        provider = 'sftp'
        and protocol = 'sftp'
        and endpoint ~ '^sftp://[A-Za-z0-9.-]+(:[0-9]{1,5})?$'
        and bucket is null
        and region is null
        and port is not null
        and port between 1 and 65535
        and remote_root is not null
        and remote_root like '/%'
        and remote_root !~ '//'
        and remote_root ~ '^(/[A-Za-z0-9_-]+)+
        and host_key_fingerprint is not null
        and host_key_fingerprint ~ '^SHA256:[A-Za-z0-9+/]{43}$'
      )
      or
      (
        provider = 'ftps'
        and protocol = 'ftps'
        and endpoint ~ '^ftps://[A-Za-z0-9.-]+(:[0-9]{1,5})?$'
        and bucket is null
        and region is null
        and port is not null
        and port in (21, 990)
        and remote_root is not null
        and remote_root like '/%'
        and remote_root !~ '//'
        and remote_root !~ '(^|/)\\.\\.?(/|$)'
        and host_key_fingerprint is null
      )
    );

alter table public.memory_storage_objects
  drop constraint if exists memory_storage_objects_provider_check;
alter table public.memory_storage_objects
  add constraint memory_storage_objects_provider_check
    check (provider in ('blomp_s3','sftp','ftps'));

alter table public.memory_storage_audit
  drop constraint if exists memory_storage_audit_provider_check;
alter table public.memory_storage_audit
  add constraint memory_storage_audit_provider_check
    check (provider in ('blomp_s3','sftp','ftps'));

-- Keep these registries private: service_role is the only supported DB access path.
alter table public.memory_storage_accounts enable row level security;
alter table public.memory_storage_objects enable row level security;
alter table public.memory_storage_audit enable row level security;
revoke all on table public.memory_storage_accounts from public, anon, authenticated;
revoke all on table public.memory_storage_objects from public, anon, authenticated;
revoke all on table public.memory_storage_audit from public, anon, authenticated;
grant all on table public.memory_storage_accounts to service_role;
grant all on table public.memory_storage_objects to service_role;
grant all on table public.memory_storage_audit to service_role;

commit;

        and host_key_fingerprint is not null
        and host_key_fingerprint ~ '^SHA256:[A-Za-z0-9+/]{43}$'
      )
      or
      (
        provider = 'ftps'
        and protocol = 'ftps'
        and endpoint ~ '^ftps://[A-Za-z0-9.-]+(:[0-9]{1,5})?$'
        and bucket is null
        and region is null
        and port is not null
        and port in (21, 990)
        and remote_root is not null
        and remote_root like '/%'
        and remote_root !~ '//'
        and remote_root ~ '^(/[A-Za-z0-9_-]+)+
        and host_key_fingerprint is null
      )
    );

alter table public.memory_storage_objects
  drop constraint if exists memory_storage_objects_provider_check;
alter table public.memory_storage_objects
  add constraint memory_storage_objects_provider_check
    check (provider in ('blomp_s3','sftp','ftps'));

alter table public.memory_storage_audit
  drop constraint if exists memory_storage_audit_provider_check;
alter table public.memory_storage_audit
  add constraint memory_storage_audit_provider_check
    check (provider in ('blomp_s3','sftp','ftps'));

-- Keep these registries private: service_role is the only supported DB access path.
alter table public.memory_storage_accounts enable row level security;
alter table public.memory_storage_objects enable row level security;
alter table public.memory_storage_audit enable row level security;
revoke all on table public.memory_storage_accounts from public, anon, authenticated;
revoke all on table public.memory_storage_objects from public, anon, authenticated;
revoke all on table public.memory_storage_audit from public, anon, authenticated;
grant all on table public.memory_storage_accounts to service_role;
grant all on table public.memory_storage_objects to service_role;
grant all on table public.memory_storage_audit to service_role;

commit;

        and host_key_fingerprint is null
      )
    );

alter table public.memory_storage_objects
  drop constraint if exists memory_storage_objects_provider_check;
alter table public.memory_storage_objects
  add constraint memory_storage_objects_provider_check
    check (provider in ('blomp_s3','sftp','ftps'));

alter table public.memory_storage_audit
  drop constraint if exists memory_storage_audit_provider_check;
alter table public.memory_storage_audit
  add constraint memory_storage_audit_provider_check
    check (provider in ('blomp_s3','sftp','ftps'));

-- Keep these registries private: service_role is the only supported DB access path.
alter table public.memory_storage_accounts enable row level security;
alter table public.memory_storage_objects enable row level security;
alter table public.memory_storage_audit enable row level security;
revoke all on table public.memory_storage_accounts from public, anon, authenticated;
revoke all on table public.memory_storage_objects from public, anon, authenticated;
revoke all on table public.memory_storage_audit from public, anon, authenticated;
grant all on table public.memory_storage_accounts to service_role;
grant all on table public.memory_storage_objects to service_role;
grant all on table public.memory_storage_audit to service_role;

commit;
