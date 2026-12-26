-- One row per task. Every rule about who can see what is here in the database,
-- so nobody can read or change another person's tasks, whatever the app does.

create table public.tasks (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('daily', 'weekly')),
  title text not null check (char_length(title) between 1 and 200),
  description text not null default '' check (char_length(description) <= 4000),
  -- 0 is Sunday, 6 is Saturday.
  day smallint check (day between 0 and 6),
  -- Minutes after midnight.
  start_minute smallint check (start_minute between 0 and 1439),
  end_minute smallint check (end_minute between 1 and 1440),
  -- Days or weeks ticked off, as YYYY-MM-DD.
  done text[] not null default '{}',
  -- One-off changes, keyed by the same dates.
  changes jsonb not null default '{}' check (jsonb_typeof(changes) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint times_come_together check (
    (start_minute is null and end_minute is null)
    or (start_minute is not null and end_minute is not null and end_minute > start_minute)
  )
);

create index tasks_by_user on public.tasks (user_id, created_at, id);

create function public.set_updated_at() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger tasks_updated_at
before update on public.tasks
for each row execute function public.set_updated_at();

alter table public.tasks enable row level security;

revoke all on public.tasks from anon, authenticated;
grant select, insert, update, delete on public.tasks to authenticated;

create policy "People see their own tasks" on public.tasks
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "People add their own tasks" on public.tasks
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "People change their own tasks" on public.tasks
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "People delete their own tasks" on public.tasks
  for delete to authenticated
  using ((select auth.uid()) = user_id);
