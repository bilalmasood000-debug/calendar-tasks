// Repeating tasks, one day at a time. A task holds its usual time, plus any
// changes for single days (daily tasks) or single weeks (weekly tasks).

import { isScheduled } from "./calendar.ts";
import { dateOf, doneKey, toDateKey, type Change, type Task } from "./tasks.ts";

export type Times = Pick<Task, "day" | "start" | "end">;
export type SetTimes = { day: number | null; start: number; end: number };

export function changeOn(task: Task, date: Date): Change | undefined {
  return task.changes[doneKey(task.kind, date)];
}

export function isSkipped(task: Task, date: Date): boolean {
  return changeOn(task, date)?.skipped === true;
}

/** The task with its times for that day or week, or null if it is skipped. */
export function withTimesFor(task: Task, date: Date): Task | null {
  const change = changeOn(task, date);
  if (!change) return task;
  if (change.skipped) return null;
  const { day, start, end } = change;
  return { ...task, day, start, end };
}

/** Like withTimesFor, but also null when the task is on another day. */
export function taskOn(task: Task, date: Date, todayKey: string): Task | null {
  if (task.kind === "once") {
    return dateOf(task, todayKey) === toDateKey(date) ? task : null;
  }
  const occurrence = withTimesFor(task, date);
  if (occurrence?.kind === "weekly" && occurrence.day !== date.getDay()) {
    return null;
  }
  return occurrence;
}

/** Sets the usual time. One-off times make no sense once it has none. */
export function setUsualTimes(task: Task, times: Times): Task {
  const next = { ...task, ...times };
  if (isScheduled(next)) return next;
  const skips = Object.entries(task.changes).filter(([, c]) => c.skipped);
  return { ...next, changes: Object.fromEntries(skips) };
}

/** Sets the time for one day or week. The usual time clears the change. */
export function setTimesOnce(task: Task, date: Date, times: SetTimes): Task {
  const { day, start, end } = times;
  if (task.day === day && task.start === start && task.end === end) {
    return clearChange(task, date);
  }
  return withChange(task, date, { skipped: false, day, start, end });
}

export function skipOnce(task: Task, date: Date): Task {
  return withChange(task, date, { skipped: true });
}

export function clearChange(task: Task, date: Date): Task {
  const changes = { ...task.changes };
  delete changes[doneKey(task.kind, date)];
  return { ...task, changes };
}

function withChange(task: Task, date: Date, change: Change): Task {
  const key = doneKey(task.kind, date);
  return { ...task, changes: { ...task.changes, [key]: change } };
}

/** "29 Dec" for a daily task, "the week of 28 Dec" for a weekly one. */
export function periodName(task: Task, date: Date): string {
  const [year, month, day] = doneKey(task.kind, date).split("-").map(Number);
  const text = new Date(year, month - 1, day).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
  return task.kind === "weekly" ? `the week of ${text}` : text;
}
