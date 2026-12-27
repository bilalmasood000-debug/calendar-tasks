-- Starts the sender every minute. The address is this project's own, so change
-- it when setting the app up in another Supabase project.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

select cron.schedule(
  'send-reminders',
  '* * * * *',
  $$
    select net.http_post(
      url := 'https://nriomdfqygsfmrundzpc.supabase.co/functions/v1/send-reminders',
      headers := jsonb_build_object(
        'content-type', 'application/json',
        'x-schedule-secret', schedule_secret
      ),
      timeout_milliseconds := 20000
    )
    from public.reminder_keys
    where public_key is null or exists (select from public.reminder_devices)
  $$
);

select cron.schedule(
  'tidy-reminders',
  '17 3 * * *',
  $$
    delete from public.sent_reminders where sent_at < now() - interval '3 days';
    -- Never reached, not even by the test notification.
    delete from public.reminder_devices
    where not confirmed and created_at < now() - interval '1 day';
    delete from cron.job_run_details where end_time < now() - interval '3 days';
  $$
);
