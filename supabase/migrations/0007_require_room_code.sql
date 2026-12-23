-- 0007_require_room_code.sql
-- Boards and cards are only reachable by the board's owner, or by a request
-- that names the board's room code in an `x-room-code` header. Before this,
-- the room code was only checked in the app, not in the database.
--
-- Deploy the app version that sends the header BEFORE applying this.
-- Tabs still running an older version need a refresh afterwards.
-- Apply via Supabase Dashboard → SQL Editor → paste this entire file → Run.

begin;

-- PostgREST exposes request headers as JSON, with lowercase names.
-- Returns null when there is no header, which matches no board.
create or replace function public.request_room_code()
returns text
language sql
stable
set search_path = ''
as $$
  select nullif(current_setting('request.headers', true), '')::json ->> 'x-room-code'
$$;

-- ── boards ────────────────────────────────────────────────────
-- Insert, update and delete stay owner-only (0002).
drop policy if exists boards_read on public.boards;
create policy boards_read on public.boards
  for select
  using (
    owner_id = (select auth.uid())
    or code = (select public.request_room_code())
  );

-- ── cards ─────────────────────────────────────────────────────
-- One rule for every action: you can reach the card's board. This subquery is
-- itself filtered by boards_read above, so the rule lives in one place.
drop policy if exists cards_read on public.cards;
create policy cards_read on public.cards
  for select
  using (board_id in (select id from public.boards));

drop policy if exists cards_insert on public.cards;
create policy cards_insert on public.cards
  for insert
  with check (board_id in (select id from public.boards));

drop policy if exists cards_update on public.cards;
create policy cards_update on public.cards
  for update
  using (board_id in (select id from public.boards))
  with check (board_id in (select id from public.boards));

drop policy if exists cards_delete on public.cards;
create policy cards_delete on public.cards
  for delete
  using (board_id in (select id from public.boards));

-- Policies are OR'd together, so a leftover one added by hand could undo all
-- of this. Stop, and roll everything back, if there is one.
do $$
declare
  extra text;
begin
  select string_agg(tablename || '.' || policyname, ', ') into extra
  from pg_policies
  where schemaname = 'public'
    and tablename in ('boards', 'cards')
    and policyname not in (
      'boards_read', 'boards_insert', 'boards_update', 'boards_delete',
      'cards_read', 'cards_insert', 'cards_update', 'cards_delete'
    );
  if extra is not null then
    raise exception 'Unexpected policies, review them first: %', extra;
  end if;
end;
$$;

commit;
