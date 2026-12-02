-- Restrict profile access without changing any existing profile data.
-- Anonymous API clients do not need direct access to profiles.
REVOKE ALL PRIVILEGES ON TABLE public.profiles FROM anon;

-- Authenticated users may update only their display name.
-- Keep SELECT rights and the existing own-profile SELECT policy unchanged.
REVOKE UPDATE ON TABLE public.profiles FROM authenticated;
GRANT UPDATE (display_name) ON TABLE public.profiles TO authenticated;

-- Restrict the profile update policy to authenticated sessions only.
DROP POLICY IF EXISTS "update own profile name" ON public.profiles;
CREATE POLICY "update own profile name"
ON public.profiles
FOR UPDATE
TO authenticated
USING (id = (SELECT auth.uid()))
WITH CHECK (id = (SELECT auth.uid()));

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
