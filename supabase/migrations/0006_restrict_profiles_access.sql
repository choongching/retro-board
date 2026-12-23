-- 0006_restrict_profiles_access.sql
-- Stops public reads of profiles, which holds every host's email.
-- The original profiles_read policy used `using (true)`, so anyone with the
-- app's public key could list all emails (and match them to boards via owner_id).
--
-- The app never reads or updates this table. Sign-up still works because the
-- handle_new_user trigger is security definer.
-- Apply via Supabase Dashboard → SQL Editor → paste this entire file → Run.

begin;

drop policy if exists profiles_read on public.profiles;
drop policy if exists profiles_read_own on public.profiles;
create policy profiles_read_own on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

-- No client updates: users could otherwise overwrite their stored email.
drop policy if exists profiles_update on public.profiles;

commit;
