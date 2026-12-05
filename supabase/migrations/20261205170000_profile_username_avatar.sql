-- Complete CASH ZONE member profiles without changing existing identities or balances.
-- Usernames are public-facing identifiers; authorization continues to rely only on
-- protected profile.role / server-side checks, never on user-editable metadata.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS username text,
  ADD COLUMN IF NOT EXISTS avatar_path text;

-- Existing rows receive a deterministic lowercase handle; existing non-empty handles
-- are preserved. The frontend normalizes new edits to the database's lowercase format.
UPDATE public.profiles
SET username = 'membre_' || lower(substr(replace(id::text, '-', ''), 1, 17))
WHERE username IS NULL OR btrim(username) = '';

ALTER TABLE public.profiles
  ALTER COLUMN username SET DEFAULT (
    'membre_' || lower(substr(replace(gen_random_uuid()::text, '-', ''), 1, 17))
  ),
  ALTER COLUMN username SET NOT NULL;

-- The preceding profile migration already creates a case-insensitive unique index.
-- Do not create a duplicate index when reconciling an already-migrated database.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.profiles'::regclass
      AND conname IN ('profiles_username_format', 'profiles_username_format_check')
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_username_format_check
      CHECK (username ~ '^[a-z0-9_]{3,24}$');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.profiles'::regclass
      AND conname = 'profiles_avatar_path_owner_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_avatar_path_owner_check
      CHECK (
        avatar_path IS NULL
        OR avatar_path ~ ('^' || id::text || '/[A-Za-z0-9._-]{1,180}$')
      );
  END IF;
END
$$;

-- Preserve the existing own-profile RLS policy and restrict UPDATE to editable fields.
REVOKE UPDATE ON TABLE public.profiles FROM authenticated;
REVOKE UPDATE (display_name, username, avatar_path) ON TABLE public.profiles FROM authenticated;
GRANT UPDATE (display_name, username, avatar_path) ON TABLE public.profiles TO authenticated;

-- Keep updated_at current without granting clients permission to edit that column.
CREATE OR REPLACE FUNCTION public.cash_zone_touch_profile_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $cash_zone_profile_updated_at$
BEGIN
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$cash_zone_profile_updated_at$;

REVOKE ALL ON FUNCTION public.cash_zone_touch_profile_updated_at() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS cash_zone_profiles_updated_at ON public.profiles;
CREATE TRIGGER cash_zone_profiles_updated_at
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.cash_zone_touch_profile_updated_at();

-- The avatars bucket and its four own-folder Storage policies are already provisioned
-- by the existing CASH ZONE schema. Do not upsert Storage metadata or rewrite policies
-- here: the live bucket is private and already has the required 5 MiB / MIME limits.

COMMENT ON COLUMN public.profiles.username IS
  'Unique case-insensitive public-facing member handle. Not used for authorization.';
COMMENT ON COLUMN public.profiles.avatar_path IS
  'Private Storage object path in the avatars bucket; first path segment must equal the profile owner UUID.';
