// Which reminders are due. This runs on the server, once a minute, so the
// phone gets them with the app closed. Plain functions with no network.

import { addDays, isScheduled } from "./calendar.ts";
import { taskOn } from "./occurrences.ts";
import { prayersOn, type Place } from "./prayers.ts";
import { formatTime, isDone, toDateKey, type Task } from "./tasks.ts";

/** How many minutes ahead a reminder goes out. */
export const LEAD = 10;

export type Reminder = {
  /** Names one start on one day, so that it is only sent once. */
  key: string;
  title: string;
  body: string;
  minutesLeft: number;
};

/** The date and the minutes after midnight on a clock in that time zone. */
export function clockIn(timeZone: string, now: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(now);
  const read = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value);
  return {
    date: new Date(read("year"), read("month") - 1, read("day")),
    minutes: read("hour") * 60 + read("minute"),
  };
}

/** Today, and tomorrow for what starts just after midnight. */
function daysFrom(timeZone: string, now: Date) {
  const { date, minutes } = clockIn(timeZone, now);
  return [
    { date, minutes },
    { date: addDays(date, 1), minutes: minutes - 1440 },
  ];
}

const isDue = (minutesLeft: number) => minutesLeft > 0 && minutesLeft <= LEAD;

const inMinutes = (n: number) => (n === 1 ? "in 1 minute" : `in ${n} minutes`);

export function dueTasks(
  tasks: Task[],
  timeZone: string,
  now: Date,
): Reminder[] {
  const days = daysFrom(timeZone, now);
  const todayKey = toDateKey(days[0].date);
  return days.flatMap(({ date, minutes }) =>
    tasks.flatMap((task) => {
      const today = taskOn(task, date, todayKey);
      if (!today || !isScheduled(today) || isDone(task, date)) return [];
      const minutesLeft = today.start - minutes;
      if (!isDue(minutesLeft)) return [];
      return {
        // Moving the task gives it a new reminder.
        key: `${task.id} ${toDateKey(date)} ${today.start}`,
        title: task.title,
        body: `Starts ${inMinutes(minutesLeft)}, at ${formatTime(today.start)}`,
        minutesLeft,
      };
    }),
  );
}

export function duePrayers(place: Place, now: Date): Reminder[] {
  return daysFrom(place.timeZone, now).flatMap(({ date, minutes }) =>
    prayersOn(date, place)
      .map((prayer) => ({ ...prayer, minutesLeft: prayer.minutes - minutes }))
      .filter(({ minutesLeft }) => isDue(minutesLeft))
      .map(({ name, minutes: at, minutesLeft }) => ({
        key: `${name} ${toDateKey(date)} ${place.timeZone}`,
        title: name,
        body: `${name} is ${inMinutes(minutesLeft)}, at ${formatTime(at)}`,
        minutesLeft,
      })),
  );
}
