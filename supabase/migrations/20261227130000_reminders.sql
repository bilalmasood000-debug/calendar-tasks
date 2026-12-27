-- Reminders: one row per phone or computer that wants them.

create table public.reminder_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Where to send. Only real push services, so the sender can't be pointed at
  -- any other address.
  endpoint text not null unique check (
    char_length(endpoint) <= 2000
    and endpoint ~ '^https://(([a-z0-9-]+\.)*push\.apple\.com|fcm\.googleapis\.com|jmt17\.google\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)/'
  ),
  -- The device's own keys. Only that device can read what we send it.
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  tasks boolean not null default false,
  prayers boolean not null default false,
  time_zone text not null check (char_length(time_zone) <= 64),
  -- The city, or a rounded location, for prayer times.
  place jsonb check (place is null or (jsonb_typeof(place) = 'object' and pg_column_size(place) <= 500)),
  -- What opens when the notification is tapped.
  app_url text not null check (app_url ~ '^https?://' and char_length(app_url) <= 200),
  -- False until the first test notification has gone out.
  confirmed boolean not null default false,
  created_at timestamptz not null default now()
);

create index reminder_devices_by_user on public.reminder_devices (user_id);

alter table public.reminder_devices enable row level security;
revoke all on public.reminder_devices from anon, authenticated;
grant select, insert, update, delete on public.reminder_devices to authenticated;

create policy "People see their own devices" on public.reminder_devices
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "People add their own devices" on public.reminder_devices
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "People change their own devices" on public.reminder_devices
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "People remove their own devices" on public.reminder_devices
  for delete to authenticated using ((select auth.uid()) = user_id);

-- What has gone out, so that nothing is sent twice. Only the sender uses it.
create table public.sent_reminders (
  device_id uuid not null references public.reminder_devices (id) on delete cascade,
  key text not null,
  sent_at timestamptz not null default now(),
  primary key (device_id, key)
);
alter table public.sent_reminders enable row level security;
revoke all on public.sent_reminders from anon, authenticated;

-- One row: the keys that prove a notification comes from this app. The sender
-- makes them the first time it runs, so they are never in the code. People can
-- read the public key and nothing else.
create table public.reminder_keys (
  only_row boolean primary key default true check (only_row),
  public_key text,
  private_key text,
  -- The schedule sends this to show that it is allowed to start the sender.
  schedule_secret text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
);
alter table public.reminder_keys enable row level security;
revoke all on public.reminder_keys from anon, authenticated;
grant select (public_key) on public.reminder_keys to authenticated;
create policy "Signed-in people read the public key" on public.reminder_keys
  for select to authenticated using (true);
insert into public.reminder_keys default values;

-- The sender's own access.
grant select on public.tasks to service_role;
grant select, update, delete on public.reminder_devices to service_role;
grant select, insert, delete on public.sent_reminders to service_role;
grant select, update on public.reminder_keys to service_role;
