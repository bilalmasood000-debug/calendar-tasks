-- Tasks that are done once, on a date, next to the daily and weekly ones.

alter table public.tasks add column due_date date;

alter table public.tasks drop constraint tasks_kind_check;
alter table public.tasks
  add constraint tasks_kind_check check (kind in ('daily', 'weekly', 'once'));

-- Only a one-time task has a date, and it always has one.
alter table public.tasks
  add constraint one_time_tasks_have_a_date
  check ((kind = 'once') = (due_date is not null));
