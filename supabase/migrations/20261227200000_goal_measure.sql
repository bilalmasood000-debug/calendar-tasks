-- How far a goal has come, when it is counted by hand instead of by its tasks:
-- {"unit": "books", "target": 12, "current": 3}

alter table public.tasks add column measure jsonb
  constraint only_goals_have_a_measure
  check (measure is null or (kind = 'goal' and jsonb_typeof(measure) = 'object'));
