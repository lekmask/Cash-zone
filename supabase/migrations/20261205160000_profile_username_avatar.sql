-- Complete CASH ZONE member profiles without changing existing identities or balances.
-- Usernames are public-facing identifiers; authorization continues to rely only on
-- protected profile.role / server-side checks, never on user-editable metadata.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS username text,
  ADD COLUMN IF NOT EXISTS avatar_path text;

UPDATE public.profiles
SET username = 'membre_' || lower(substr(replace(id::text, '-', ''), 1, 8))
WHERE username IS NULL OR btrim(username) = '';

ALTER TABLE public.profiles
  ALTER COLUMN username SET DEFAULT (
    'membre_' || lower(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))
  ),
  ALTER COLUMN username SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_lower_uidx
  ON public.profiles (lower(username));

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.profiles'::regclass
      AND conname = 'profiles_username_format_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_username_format_check
      CHECK (username ~ '^[A-Za-z0-9_]{3,24}$');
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

-- Private profile-photo bucket. Each authenticated user can only access their own folder.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'avatars',
  'avatars',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']::text[]
)
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp']::text[];

ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE storage.objects TO authenticated;

DROP POLICY IF EXISTS "cash_zone_avatar_select_own" ON storage.objects;
CREATE POLICY "cash_zone_avatar_select_own"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'avatars'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
);

DROP POLICY IF EXISTS "cash_zone_avatar_insert_own" ON storage.objects;
CREATE POLICY "cash_zone_avatar_insert_own"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'avatars'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
);

DROP POLICY IF EXISTS "cash_zone_avatar_update_own" ON storage.objects;
CREATE POLICY "cash_zone_avatar_update_own"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'avatars'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
)
WITH CHECK (
  bucket_id = 'avatars'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
);

DROP POLICY IF EXISTS "cash_zone_avatar_delete_own" ON storage.objects;
CREATE POLICY "cash_zone_avatar_delete_own"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'avatars'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
);

COMMENT ON COLUMN public.profiles.username IS
  'Unique case-insensitive public-facing member handle. Not used for authorization.';
COMMENT ON COLUMN public.profiles.avatar_path IS
  'Private Storage object path in the avatars bucket; first path segment must equal the profile owner UUID.';
