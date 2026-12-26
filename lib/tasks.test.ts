import { describe, expect, it } from "vitest";
import {
  createTask,
  formatTime,
  groupTasks,
  isDone,
  mondayOf,
  parseSaved,
  parseTimes,
  titlesFromText,
  toDateKey,
  toggleDone,
  type Task,
} from "./tasks";

const task = (change: Partial<Task>): Task => ({
  ...createTask("daily", "Task", "id", ""),
  ...change,
});

describe("weeks", () => {
  it("start on Monday, so Sunday belongs to the week before", () => {
    expect(toDateKey(mondayOf(new Date(2026, 11, 27)))).toBe("2026-12-21");
    expect(toDateKey(mondayOf(new Date(2026, 11, 28)))).toBe("2026-12-28");
  });
  it("can cross a year", () => {
    expect(toDateKey(mondayOf(new Date(2027, 0, 1)))).toBe("2026-12-28");
  });
});

describe("ticking off", () => {
  const sunday = new Date(2026, 11, 27);
  const monday = new Date(2026, 11, 28);
  it("resets a daily task the next day", () => {
    const t = toggleDone(task({ kind: "daily" }), sunday);
    expect(isDone(t, sunday)).toBe(true);
    expect(isDone(t, monday)).toBe(false);
  });
  it("keeps a weekly task done until Monday", () => {
    const t = toggleDone(task({ kind: "weekly" }), new Date(2026, 11, 23));
    expect(isDone(t, sunday)).toBe(true);
    expect(isDone(t, monday)).toBe(false);
  });
  it("can be undone", () => {
    const t = toggleDone(toggleDone(task({}), sunday), sunday);
    expect(t.done).toEqual([]);
  });
});

describe("times", () => {
  it("formats 12-hour times", () => {
    expect([0, 450, 720, 1440].map(formatTime)).toEqual([
      "12 AM",
      "7:30 AM",
      "12 PM",
      "12 AM",
    ]);
  });
  it("reads a start and end", () => {
    expect(parseTimes("09:00", "10:30")).toEqual({
      ok: true,
      start: 540,
      end: 630,
    });
    expect(parseTimes("", "")).toEqual({ ok: true, start: null, end: null });
  });
  it("treats an end of 00:00 as midnight", () => {
    expect(parseTimes("23:00", "00:00")).toEqual({
      ok: true,
      start: 1380,
      end: 1440,
    });
  });
  it("rejects half-filled or reversed times", () => {
    expect(parseTimes("09:00", "").ok).toBe(false);
    expect(parseTimes("", "09:00").ok).toBe(false);
    expect(parseTimes("10:00", "09:00").ok).toBe(false);
  });
});

describe("groups", () => {
  it("puts daily tasks in time order by part of the day", () => {
    const groups = groupTasks(
      [
        task({ id: "none" }),
        task({ id: "late", start: 1200, end: 1230 }),
        task({ id: "nine", start: 540, end: 570 }),
        task({ id: "seven", start: 420, end: 450 }),
      ],
      "daily",
    );
    expect(groups.map((g) => [g.label, g.tasks.map((t) => t.id)])).toEqual([
      ["Morning", ["seven", "nine"]],
      ["Evening", ["late"]],
      ["No time yet", ["none"]],
    ]);
  });
  it("lists weekly tasks Monday to Sunday, then unscheduled", () => {
    const groups = groupTasks(
      [null, 0, 1].map((day) => task({ kind: "weekly", day })),
      "weekly",
    );
    expect(groups.map((g) => g.label)).toEqual([
      "Monday",
      "Sunday",
      "No day yet",
    ]);
  });
});

describe("text and saved data", () => {
  it("makes one task per line", () => {
    expect(titlesFromText(" Walk \r\n\nRead\n")).toEqual(["Walk", "Read"]);
  });
  it("upgrades tasks saved before one-off changes existed", () => {
    const { changes, createdAt, ...old } = task({});
    expect([changes, createdAt]).toEqual([{}, ""]);
    expect(parseSaved(JSON.stringify([old]))).toEqual([
      { ...old, changes: {}, createdAt: "1970-01-01T00:00:00.000Z" },
    ]);
  });
  it("reads back what was saved and refuses anything else", () => {
    const tasks = [task({ start: 540, end: 600 })];
    expect(parseSaved(JSON.stringify(tasks))).toEqual(tasks);
    expect(parseSaved("not json")).toBeNull();
    const badChange = { "2026-12-27": { skipped: false, start: 9 } };
    expect(
      parseSaved(JSON.stringify([{ ...tasks[0], changes: badChange }])),
    ).toBeNull();
    expect(parseSaved('[{"id":"x"}]')).toBeNull();
    expect(
      parseSaved(JSON.stringify([task({ start: 600, end: 540 })])),
    ).toBeNull();
  });
});
