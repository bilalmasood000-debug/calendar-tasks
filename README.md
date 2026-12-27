# Dayline

A personal planner: write one-time, daily and weekly tasks line by line, then give each one a time.

## Run it on your Mac

You need [Node.js](https://nodejs.org) LTS.

```bash
npm install
npm run dev
```

Open http://localhost:3000. Without signing in, tasks are saved in that browser only.

## Accounts and the database

Signed in, tasks sync between devices, and changes made offline are sent later. The rules in the database keep each person's tasks private.

The app uses the Supabase project set in `lib/supabase.ts`. To use another one:

1. Create a project on [Supabase](https://supabase.com).
2. In its SQL Editor, run the files in `supabase/migrations/` in order.
3. Copy `.env.example` to `.env.local` and fill in the project URL and publishable key.
4. For reminders, put that project's address in the `_schedule.sql` file before running it, and deploy `supabase/functions/send-reminders`.
5. Restart `npm run dev`.

## Check your changes

```bash
npm test
npm run lint
npm run build
```

## Where things are

| Path                                | What it holds                                            |
| ----------------------------------- | -------------------------------------------------------- |
| `app/`                              | The page, layout and styles                              |
| `components/`                       | The task lists, the calendar views and the details panel |
| `lib/tasks.ts`                      | The rules: weeks, ticking off, grouping, times           |
| `lib/calendar.ts`                   | Calendar rules: dates shown, snapping, overlaps          |
| `lib/occurrences.ts`                | Changing or skipping a repeating task once               |
| `lib/notes.ts`                      | Turning a description into headings, text and link cards |
| `lib/prayers.ts`                    | Prayer times for each city                               |
| `lib/goals.ts`                      | Goals for the year, and how each one's week is going     |
| `lib/holidays.ts`                   | Public holidays in Pakistan, the UAE and Egypt           |
| `lib/place-store.ts`                | Which city to use for prayer times                       |
| `lib/task-store.ts`                 | Saving and loading                                       |
| `lib/sync.ts`, `lib/sync-engine.ts` | Keeping the account and this device the same             |
| `lib/auth.ts`                       | Signing in and out                                       |
| `lib/reminders.ts`, `lib/push.ts`   | Which reminders are due, and turning them on             |
| `public/sw.js`                      | Shows a reminder when the app is closed                  |
| `supabase/`                         | The database tables, their privacy rules and tests       |
| `supabase/functions/`               | Sends the reminders. Runs on Supabase every minute       |
| `lib/clock.ts`                      | Today's date and the current time                        |

## Plan

- [x] 1. Task lists
- [x] 2. Day view with drag to schedule
- [x] 3. Week and month views
- [x] 4. Repeating tasks, with changes to a single day
- [x] 5. Login and database
- [ ] 6. Publish on the web (home-screen icon ready)
