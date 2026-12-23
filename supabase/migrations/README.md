# Supabase migrations

Numbered SQL files applied in order. Apply manually via **Supabase Dashboard → SQL Editor → New query → paste → Run**.

## Apply order

1. `0001_init_schema.sql` — tables (profiles, boards, cards) + auto-profile trigger
2. `0002_rls_policies.sql` — Row-Level Security policies. Apply AFTER 0001.
3. `0003_security_revoke_handle_new_user_rpc.sql`: blocks direct calls to the sign-up trigger function
4. `0004_relax_cards_delete.sql`: lets anyone delete cards (share-link model)
5. `0005_boards_started_at.sql`: adds the lobby state
6. `0006_restrict_profiles_access.sql`: stops public reads of host emails. Don't skip this one.
7. `0007_require_room_code.sql`: requires the room code to reach a board or its cards. Don't skip this one. On a live site, deploy the app version that sends the code first.

## Verification after applying

In the SQL Editor, run:

```sql
-- Tables exist
select table_name from information_schema.tables
where table_schema = 'public' and table_name in ('profiles','boards','cards');

-- RLS is on
select tablename, rowsecurity from pg_tables
where schemaname = 'public' and tablename in ('profiles','boards','cards');

-- Policies exist
select schemaname, tablename, policyname from pg_policies
where schemaname = 'public';
```

Expected:
- 3 rows in the first query (profiles, boards, cards)
- All 3 should have `rowsecurity = true` in the second query
- 9 rows in the third query (read/insert/update/delete policies across the three tables)

## Rolling back

If something goes wrong, you can drop everything with:

```sql
drop table if exists public.cards cascade;
drop table if exists public.boards cascade;
drop table if exists public.profiles cascade;
drop function if exists public.handle_new_user cascade;
```

Then re-apply every migration in order. Stopping early leaves host emails, boards, and cards publicly readable.
