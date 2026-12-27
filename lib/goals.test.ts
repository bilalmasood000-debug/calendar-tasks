import { describe, expect, it } from "vitest";
import { createGoal, goalsByYear, planningYear, weekProgress } from "./goals";
import { skipOnce } from "./occurrences";
import { createTask, parseSaved, toggleDone, type Task } from "./tasks";

const wednesday = new Date(2027, 2, 10);
const monday = new Date(2027, 2, 8);
const goal = (id: string, year: number) => createGoal("Goal", year, id, "");
const task = (change: Partial<Task>): Task => ({
  ...createTask("daily", "Task", "id", "2027-01-01T08:00:00.000Z"),
  ...change,
});

describe("goals", () => {
  it("are for the next year once it is December", () => {
    expect(planningYear(new Date(2026, 11, 1))).toBe(2027);
    expect(planningYear(new Date(2027, 0, 1))).toBe(2027);
    expect(planningYear(new Date(2027, 10, 30))).toBe(2027);
  });
  it("show this year's next to the ones being planned", () => {
    const years = (goals: Task[], today: Date) =>
      goalsByYear(goals, today).map((g) => [g.year, g.goals.length]);
    const goals = [goal("a", 2027), goal("b", 2028)];
    expect(years([], new Date(2026, 11, 27))).toEqual([[2027, 0]]);
    expect(years(goals, wednesday)).toEqual([[2027, 1]]);
    expect(years(goals, new Date(2027, 11, 5))).toEqual([
      [2027, 1],
      [2028, 1],
    ]);
  });
  it("can be read back after saving", () => {
    const goals = [goal("a", 2027)];
    expect(parseSaved(JSON.stringify(goals))).toEqual(goals);
  });
});

describe("a goal's week", () => {
  it("counts each day of a daily task, apart from skipped ones", () => {
    const walk = toggleDone(toggleDone(task({}), monday), wednesday);
    expect(weekProgress([walk], wednesday)).toEqual({ done: 2, total: 7 });
    const skipped = skipOnce(walk, new Date(2027, 2, 9));
    expect(weekProgress([skipped], wednesday)).toEqual({ done: 2, total: 6 });
  });
  it("starts counting on the day a daily task was added", () => {
    const added = task({ createdAt: new Date(2027, 2, 12, 9).toISOString() });
    expect(weekProgress([added], wednesday)).toEqual({ done: 0, total: 3 });
  });
  it("counts weekly tasks once and one-time tasks in their own week", () => {
    const once = (date: string) => task({ kind: "once", date });
    const tasks = [
      toggleDone(task({ kind: "weekly", day: 5 }), wednesday),
      once("2027-03-12"),
      // Late, so it is today's now.
      once("2027-02-01"),
      once("2027-03-20"),
    ];
    expect(weekProgress(tasks, wednesday)).toEqual({ done: 1, total: 3 });
    expect(weekProgress([], wednesday)).toEqual({ done: 0, total: 0 });
  });
});
