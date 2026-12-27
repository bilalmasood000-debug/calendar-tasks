import { describe, expect, it } from "vitest";
import {
  createGoal,
  goalProgress,
  goalsByYear,
  measureFromTitle,
  planningYear,
  toPercent,
  weekProgress,
} from "./goals";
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

describe("a goal's year", () => {
  const start = "2026-12-27T18:00:00.000Z";
  const at = (g: Task, tasks: Task[]) => goalProgress(g, tasks).text;

  it("counts its tasks over the whole year", () => {
    const walk = task({ createdAt: start, done: ["2026-12-30", "2027-01-01"] });
    expect(at(goal("a", 2027), [walk])).toBe("1 of 365 tasks");
    // Three sessions a week, for 52 weeks.
    const gym = [1, 3, 5].map((day) =>
      task({ kind: "weekly", day, createdAt: start, done: ["2027-01-04"] }),
    );
    expect(at(goal("a", 2027), gym)).toBe("3 of 156 tasks");
  });
  it("counts from when a task was added, without skipped days", () => {
    const createdAt = new Date(2027, 11, 22, 9).toISOString();
    const late = skipOnce(task({ createdAt }), new Date(2027, 11, 25));
    expect(at(goal("a", 2027), [late])).toBe("0 of 9 tasks");
  });
  it("uses the goal's own number when it has one", () => {
    const books = createGoal("Read 12 books", 2027, "a", "");
    expect(books.measure).toEqual({ unit: "books", target: 12, current: 0 });
    const some = { ...books, measure: { ...books.measure!, current: 3 } };
    expect(goalProgress(some, [])).toEqual({
      share: 0.25,
      text: "3 of 12 books",
    });
    const extra = { ...books, measure: { ...books.measure!, current: 15 } };
    expect(goalProgress(extra, []).share).toBe(1);
  });
  it("is complete once achieved, and never rounds up to that", () => {
    const done = toggleDone(goal("a", 2027), wednesday);
    expect(goalProgress(done, [])).toEqual({ share: 1, text: "Achieved" });
    expect(toPercent(0.999)).toBe("99%");
  });
  it("only reads a number at the end of a title", () => {
    expect(measureFromTitle("Hit the gym at least 3 times a week")).toBeNull();
    expect(measureFromTitle("2x income")).toBeNull();
    expect(measureFromTitle("Read 0 books")).toBeNull();
  });
});
