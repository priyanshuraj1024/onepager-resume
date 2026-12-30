-- Run once in Supabase: SQL Editor > New query > paste > Run. Safe to run again.
create table if not exists public.docs (
  user_id uuid   not null default auth.uid() references auth.users (id) on delete cascade,
  id      text   not null check (char_length(id) between 1 and 64),
  updated bigint not null,
  data    jsonb,                       -- null means "deleted", so other devices delete it too
  primary key (user_id, id),
  constraint docs_size check (data is null or octet_length(data::text) < 1500000)
);
alter table public.docs enable row level security;
revoke all on public.docs from anon;
grant select, insert, update, delete on public.docs to authenticated;

-- Each person can only ever see and change their own rows.
drop policy if exists "own rows" on public.docs;
create policy "own rows" on public.docs for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Lets a signed-in person delete their own account and everything in it.
create or replace function public.delete_me() returns void
  language sql security definer set search_path = ''
  as $$ delete from auth.users where id = auth.uid() $$;
revoke all on function public.delete_me() from public, anon;
grant execute on function public.delete_me() to authenticated;
