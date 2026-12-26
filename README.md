# Calendar and tasks

A personal planner: write daily and weekly tasks line by line, then give each one a time.

## Run it on your Mac

You need [Node.js](https://nodejs.org) LTS.

```bash
npm install
npm run dev
```

Open http://localhost:3000. Tasks are saved in that browser only until the database is added in step 5.

## Check your changes

```bash
npm test
npm run lint
npm run build
```

## Where things are

| Path | What it holds |
|---|---|
| `app/` | The page, layout and styles |
| `components/` | The task lists, the calendar views and the details panel |
| `lib/tasks.ts` | The rules: weeks, ticking off, grouping, times |
| `lib/calendar.ts` | Calendar rules: dates shown, snapping, overlaps |
| `lib/occurrences.ts` | Changing or skipping a repeating task once |
| `lib/prayers.ts` | Prayer times for each city |
| `lib/place-store.ts` | Which city to use for prayer times |
| `lib/task-store.ts` | Saving and loading |
| `lib/clock.ts` | Today's date and the current time |

## Plan

- [x] 1. Task lists
- [x] 2. Day view with drag to schedule
- [x] 3. Week and month views
- [x] 4. Repeating tasks, with changes to a single day
- [ ] 5. Login and database
- [ ] 6. Publish on the web
