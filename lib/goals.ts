// The few big things for a year, and the tasks that work towards them. A goal
// is saved like a task, with kind "goal" and a date on the last day of its year.

import { weekOf } from "./calendar.ts";
import { isSkipped } from "./occurrences.ts";
import {
  createTask,
  dateOf,
  fromDateKey,
  isDone,
  toDateKey,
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
  return createTask("goal", title, id, createdAt, `${year}-12-31`);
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

/** What was planned this week for these tasks, and how much of it is done. */
export function weekProgress(tasks: Task[], today: Date) {
  const todayKey = toDateKey(today);
  const week = weekOf(today);
  const weekKeys = week.map(toDateKey);
  let done = 0;
  let total = 0;
  const count = (isTicked: boolean) => {
    total += 1;
    if (isTicked) done += 1;
  };
  for (const task of tasks) {
    if (task.kind === "daily") {
      // The days before it was added don't count as missed.
      const added = toDateKey(new Date(task.createdAt));
      week
        .filter((day) => toDateKey(day) >= added && !isSkipped(task, day))
        .forEach((day) => count(isDone(task, day)));
    } else if (task.kind === "weekly") {
      if (!isSkipped(task, today)) count(isDone(task, today));
    } else if (weekKeys.includes(dateOf(task, todayKey) ?? "")) {
      count(isDone(task, fromDateKey(todayKey)));
    }
  }
  return { done, total };
}
