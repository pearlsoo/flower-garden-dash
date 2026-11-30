ALTER TABLE public.profiles
  ALTER COLUMN username DROP NOT NULL;

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS flower_profiles_username_max_15;
ALTER TABLE public.profiles
  ADD CONSTRAINT flower_profiles_username_max_15
  CHECK (username IS NULL OR char_length(username) <= 15);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;

DROP POLICY IF EXISTS flower_profiles_select_own ON public.profiles;
CREATE POLICY flower_profiles_select_own
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS flower_profiles_insert_own ON public.profiles;
CREATE POLICY flower_profiles_insert_own
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS flower_profiles_update_own ON public.profiles;
CREATE POLICY flower_profiles_update_own
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);
