import { describe, expect, it } from "vitest";
import {
  isScheduled,
  layOut,
  monthGrid,
  moveTo,
  occursOn,
  resizeTo,
  timeProgress,
  weekOf,
  type Scheduled,
} from "./calendar";
import { createTask, toDateKey, type Task } from "./tasks";

const task = (change: Partial<Task>): Task => ({
  ...createTask("daily", "Task", "id"),
  ...change,
});
const block = (id: string, start: number, end: number) =>
  task({ id, start, end }) as Scheduled;

describe("dates", () => {
  it("shows Monday to Sunday", () => {
    const week = weekOf(new Date(2026, 11, 27)).map(toDateKey);
    expect([week[0], week[6]]).toEqual(["2026-12-21", "2026-12-27"]);
  });
  it("fills the month out to whole weeks", () => {
    const days = monthGrid(new Date(2026, 11, 15)).map(toDateKey);
    expect([days.length, days[0], days.at(-1)]).toEqual([
      35,
      "2026-11-30",
      "2027-01-03",
    ]);
    // February 2027 starts on a Monday and is exactly four weeks long.
    expect(monthGrid(new Date(2027, 1, 1))).toHaveLength(28);
  });
});

describe("time passed", () => {
  it("counts days in the week, month and year", () => {
    expect(timeProgress(new Date(2026, 11, 27))).toEqual({
      week: { day: 7, total: 7 },
      month: { day: 27, total: 31 },
      year: { day: 361, total: 365 },
    });
  });
  it("handles leap years and the first day", () => {
    expect(timeProgress(new Date(2028, 11, 31)).year).toEqual({
      day: 366,
      total: 366,
    });
    expect(timeProgress(new Date(2027, 0, 1)).year.day).toBe(1);
  });
});

describe("scheduling", () => {
  it("needs a day for weekly tasks", () => {
    const times = { start: 540, end: 600 };
    expect(isScheduled(task(times))).toBe(true);
    expect(isScheduled(task({ kind: "weekly", ...times }))).toBe(false);
    expect(isScheduled(task({ kind: "weekly", day: 0, ...times }))).toBe(true);
  });
  it("shows weekly tasks only on their day", () => {
    const sunday = new Date(2026, 11, 27);
    expect(occursOn(task({ kind: "weekly", day: 0 }), sunday)).toBe(true);
    expect(occursOn(task({ kind: "weekly", day: 1 }), sunday)).toBe(false);
    expect(occursOn(task({}), sunday)).toBe(true);
  });
  it("snaps to 15 minutes and stays inside the day", () => {
    expect(moveTo(547, 60)).toEqual({ start: 540, end: 600 });
    expect(moveTo(-40, 60)).toEqual({ start: 0, end: 60 });
    expect(moveTo(1430, 60)).toEqual({ start: 1380, end: 1440 });
  });
  it("never resizes below 15 minutes or past midnight", () => {
    expect(resizeTo(540, 500)).toEqual({ start: 540, end: 555 });
    expect(resizeTo(540, 5000)).toEqual({ start: 540, end: 1440 });
  });
});

describe("overlaps", () => {
  const lanes = (...blocks: Scheduled[]) =>
    layOut(blocks).map((p) => [p.task.id, p.lane, p.lanes]);
  it("gives separate and back-to-back tasks the full width", () => {
    expect(lanes(block("a", 0, 60), block("b", 60, 120))).toEqual([
      ["a", 0, 1],
      ["b", 0, 1],
    ]);
  });
  it("puts overlapping tasks side by side and reuses free lanes", () => {
    expect(
      lanes(block("long", 0, 180), block("b", 30, 60), block("c", 60, 90)),
    ).toEqual([
      ["long", 0, 2],
      ["b", 1, 2],
      ["c", 1, 2],
    ]);
  });
});
