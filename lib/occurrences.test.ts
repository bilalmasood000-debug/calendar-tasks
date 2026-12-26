import { describe, expect, it } from "vitest";
import {
  clearChange,
  isSkipped,
  periodName,
  setTimesOnce,
  setUsualTimes,
  skipOnce,
  taskOn,
} from "./occurrences";
import { createTask, type Task } from "./tasks";

const monday = new Date(2026, 11, 28);
const tuesday = new Date(2026, 11, 29);
const nextTuesday = new Date(2027, 0, 5);

const make = (change: Partial<Task>): Task => ({
  ...createTask("daily", "Walk", "id", ""),
  start: 420,
  end: 465,
  ...change,
});

describe("daily tasks", () => {
  it("can change time on one day only", () => {
    const task = setTimesOnce(make({}), tuesday, {
      day: null,
      start: 480,
      end: 525,
    });
    expect(taskOn(task, tuesday)?.start).toBe(480);
    expect(taskOn(task, monday)?.start).toBe(420);
  });
  it("can be skipped on one day and brought back", () => {
    const task = skipOnce(make({}), tuesday);
    expect(taskOn(task, tuesday)).toBeNull();
    expect(isSkipped(task, monday)).toBe(false);
    expect(taskOn(clearChange(task, tuesday), tuesday)?.start).toBe(420);
  });
  it("forgets a change that matches the usual time", () => {
    const moved = setTimesOnce(make({}), tuesday, {
      day: null,
      start: 480,
      end: 525,
    });
    const back = setTimesOnce(moved, tuesday, {
      day: null,
      start: 420,
      end: 465,
    });
    expect(back.changes).toEqual({});
  });
});

describe("weekly tasks", () => {
  const weekly = make({ kind: "weekly", day: 1 });
  it("can move to another day for one week", () => {
    const task = setTimesOnce(weekly, monday, { day: 2, start: 420, end: 465 });
    expect(taskOn(task, monday)).toBeNull();
    expect(taskOn(task, tuesday)?.day).toBe(2);
    expect(taskOn(task, nextTuesday)).toBeNull();
    expect(taskOn(task, new Date(2027, 0, 4))?.day).toBe(1);
  });
  it("are skipped for the whole week", () => {
    expect(isSkipped(skipOnce(weekly, monday), new Date(2027, 0, 3))).toBe(
      true,
    );
  });
});

describe("usual times", () => {
  it("keep one-off changes when they move", () => {
    const once = setTimesOnce(make({}), tuesday, {
      day: null,
      start: 480,
      end: 525,
    });
    const task = setUsualTimes(once, { day: null, start: 600, end: 645 });
    expect(taskOn(task, tuesday)?.start).toBe(480);
    expect(taskOn(task, monday)?.start).toBe(600);
  });
  it("drop one-off times when removed, but keep skipped days", () => {
    const once = setTimesOnce(make({}), tuesday, {
      day: null,
      start: 480,
      end: 525,
    });
    const task = setUsualTimes(skipOnce(once, monday), {
      day: null,
      start: null,
      end: null,
    });
    expect(taskOn(task, tuesday)?.start).toBeNull();
    expect(isSkipped(task, monday)).toBe(true);
  });
});

it("names the day or the week", () => {
  expect(periodName(make({}), tuesday)).toBe("29 Dec");
  expect(periodName(make({ kind: "weekly" }), tuesday)).toBe(
    "the week of 28 Dec",
  );
});
