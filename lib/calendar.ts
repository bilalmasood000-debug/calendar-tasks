// Rules for the Day, Week and Month views. Plain functions, like tasks.ts.

import { mondayOf, type Task } from "./tasks";

export const DAY_MINUTES = 1440;
export const SNAP = 15;
export const DEFAULT_LENGTH = 60;

export type Scheduled = Task & { start: number; end: number };

/** Ready to draw on the grid. A weekly task needs a day as well as a time. */
export function isScheduled(task: Task): task is Scheduled {
  return (
    task.start !== null &&
    task.end !== null &&
    (task.kind === "daily" || task.day !== null)
  );
}

export function occursOn(task: Task, date: Date): boolean {
  return task.kind === "daily" || task.day === date.getDay();
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export function weekOf(date: Date): Date[] {
  const monday = mondayOf(date);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** Every date shown for a month: whole weeks, Monday to Sunday. */
export function monthGrid(date: Date): Date[] {
  const first = mondayOf(new Date(date.getFullYear(), date.getMonth(), 1));
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  const days: Date[] = [];
  for (let day = first; day <= last || days.length % 7; day = addDays(day, 1)) {
    days.push(day);
  }
  return days;
}

const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));

/** Where a block lands when it is dropped with its top at `minutes`. */
export function moveTo(minutes: number, length: number) {
  const start = clamp(
    Math.round(minutes / SNAP) * SNAP,
    0,
    DAY_MINUTES - length,
  );
  return { start, end: start + length };
}

/** Where a block ends when its bottom edge is dragged to `minutes`. */
export function resizeTo(start: number, minutes: number) {
  const end = clamp(
    Math.round(minutes / SNAP) * SNAP,
    Math.min(start + SNAP, DAY_MINUTES),
    DAY_MINUTES,
  );
  return { start, end };
}

export type Placed = { task: Scheduled; lane: number; lanes: number };

/** Puts tasks that overlap side by side. */
export function layOut(tasks: Scheduled[]): Placed[] {
  const sorted = [...tasks].sort((a, b) => a.start - b.start || b.end - a.end);
  const placed: Placed[] = [];
  let cluster: Placed[] = [];
  let laneEnds: number[] = [];

  const closeCluster = () => {
    cluster.forEach((p) => (p.lanes = laneEnds.length));
    placed.push(...cluster);
    cluster = [];
    laneEnds = [];
  };

  for (const task of sorted) {
    if (cluster.length && task.start >= Math.max(...laneEnds)) closeCluster();
    let lane = laneEnds.findIndex((end) => end <= task.start);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = task.end;
    cluster.push({ task, lane, lanes: 1 });
  }
  closeCluster();
  return placed;
}

/** Today counts as `day`, so `day - 1` days have fully passed. */
export type Period = { day: number; total: number };

export function timeProgress(
  today: Date,
): Record<"week" | "month" | "year", Period> {
  const [y, m, d] = [today.getFullYear(), today.getMonth(), today.getDate()];
  // Counted in UTC, where every day is exactly 24 hours long.
  const daysBetween = (from: number, to: number) => (to - from) / 86_400_000;
  const newYear = Date.UTC(y, 0, 1);
  return {
    week: { day: ((today.getDay() + 6) % 7) + 1, total: 7 },
    month: { day: d, total: new Date(y, m + 1, 0).getDate() },
    year: {
      day: daysBetween(newYear, Date.UTC(y, m, d)) + 1,
      total: daysBetween(newYear, Date.UTC(y + 1, 0, 1)),
    },
  };
}
