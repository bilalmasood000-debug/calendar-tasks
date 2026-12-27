// The few big things for a year, and the tasks that work towards them. A goal
// is saved like a task, with kind "goal" and a date on the last day of its year.

import { weekOf } from "./calendar.ts";
import { isSkipped } from "./occurrences.ts";
import {
  createTask,
  dateOf,
  doneKey,
  isDone,
  toDateKey,
  type Measure,
  type Task,
} from "./tasks.ts";

/** Few enough to keep in mind. */
export const MAX_GOALS = 6;

const DECEMBER = 11;

export const yearOf = (goal: Task) => Number(goal.date?.slice(0, 4));

/** In December, new goals are for the year ahead. */
export function planningYear(today: Date): number {
  return today.getFullYear() + (today.getMonth() === DECEMBER ? 1 : 0);
}

export function createGoal(
  title: string,
  year: number,
  id: string,
  createdAt: string,
): Task {
  return {
    ...createTask("goal", title, id, createdAt, `${year}-12-31`),
    measure: measureFromTitle(title),
  };
}

/** This year's goals, if there are any, and the ones for the planning year. */
export function goalsByYear(
  goals: Task[],
  today: Date,
): { year: number; goals: Task[] }[] {
  const planning = planningYear(today);
  const years = new Set([today.getFullYear(), planning]);
  return [...years]
    .map((year) => ({ year, goals: goals.filter((g) => yearOf(g) === year) }))
    .filter((group) => group.goals.length > 0 || group.year === planning);
}

type Tally = { done: number; total: number };

const THURSDAY = 4;

/**
 * What was planned on these days, and how much of it is done. A weekly task
 * counts once a week. Its week belongs to the year that its Thursday is in.
 */
function tally(
  tasks: Task[],
  days: Date[],
  counts: (oneTimeTask: Task) => boolean,
): Tally {
  let done = 0;
  let total = 0;
  for (const task of tasks) {
    if (task.kind === "once") {
      if (!counts(task)) continue;
      total += 1;
      if (task.done[0]) done += 1;
      continue;
    }
    // The time before it was added doesn't count as missed.
    const added = doneKey(task.kind, new Date(task.createdAt));
    for (const day of days) {
      if (task.kind === "weekly" && day.getDay() !== THURSDAY) continue;
      if (doneKey(task.kind, day) < added || isSkipped(task, day)) continue;
      total += 1;
      if (isDone(task, day)) done += 1;
    }
  }
  return { done, total };
}

export function weekProgress(tasks: Task[], today: Date): Tally {
  const todayKey = toDateKey(today);
  const week = weekOf(today);
  const keys = week.map(toDateKey);
  return tally(tasks, week, (t) => keys.includes(dateOf(t, todayKey) ?? ""));
}

/** Its repeating tasks over the whole year, and every one-time task. */
function yearTally(tasks: Task[], year: number): Tally {
  const days: Date[] = [];
  const day = new Date(year, 0, 1);
  while (day.getFullYear() === year) {
    days.push(new Date(day));
    day.setDate(day.getDate() + 1);
  }
  return tally(tasks, days, () => true);
}

export type Progress = {
  /** From 0 to 1. */
  share: number;
  text: string;
};

/** How far a goal has come: by its own number, or else by its tasks. */
export function goalProgress(goal: Task, tasks: Task[]): Progress {
  if (goal.done[0]) return { share: 1, text: "Achieved" };
  if (goal.measure) {
    const { unit, target, current } = goal.measure;
    const text =
      unit === "%" && target === 100
        ? "by your estimate"
        : `${format(current)} of ${format(target)} ${unit}`.trim();
    return { share: Math.min(1, current / target), text };
  }
  const { done, total } = yearTally(tasks, yearOf(goal));
  if (total === 0) return { share: 0, text: "no tasks yet" };
  return {
    share: done / total,
    text: `${format(done)} of ${format(total)} tasks`,
  };
}

const format = (n: number) => n.toLocaleString("en-GB");

/** Rounded down, so it only says 100% when it is all done. */
export const toPercent = (share: number) => `${Math.floor(share * 100)}%`;

/** For a title like "Read 12 books". Null when it doesn't end in a number. */
export function measureFromTitle(title: string): Measure | null {
  const match = title.trim().match(/(\d{1,6}) (\p{L}{1,20})$/u);
  const target = Number(match?.[1]);
  return match && target ? { unit: match[2], target, current: 0 } : null;
}
