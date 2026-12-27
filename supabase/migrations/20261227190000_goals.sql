-- Goals for a year. They are kept with the tasks, so they sync the same way.
-- A goal's date is the last day to reach it, and tasks can work towards one.

-- Not a foreign key: a task keeps its link while a deleted goal can be undone.
alter table public.tasks add column goal_id uuid;

alter table public.tasks drop constraint tasks_kind_check;
alter table public.tasks
  add constraint tasks_kind_check
  check (kind in ('daily', 'weekly', 'once', 'goal'));

alter table public.tasks drop constraint one_time_tasks_have_a_date;
alter table public.tasks
  add constraint one_time_tasks_and_goals_have_a_date
  check ((kind in ('once', 'goal')) = (due_date is not null));

alter table public.tasks
  add constraint goals_have_no_goal check (kind <> 'goal' or goal_id is null);
