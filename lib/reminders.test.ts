import { describe, expect, it } from "vitest";
import { setTimesOnce, skipOnce } from "./occurrences.ts";
import { CITIES, prayersOn } from "./prayers.ts";
import { duePrayers, dueTasks } from "./reminders.ts";
import { createTask, toggleDone, type Task } from "./tasks.ts";

const LAHORE = "Asia/Karachi"; // UTC+5
const sunday = new Date(2026, 11, 27);
/** 27 December 2026, at that time in Lahore. */
const at = (time: string, day = "27") =>
  new Date(`2026-12-${day}T${time}:20+05:00`);

const daily = (start: number | null): Task => ({
  ...createTask("daily", "Gym", "gym", "2026-12-01T00:00:00.000Z"),
  start,
  end: start === null ? null : start + 60,
});
const bodies = (task: Task, now: Date, zone = LAHORE) =>
  dueTasks([task], zone, now).map((r) => r.body);
const five = 17 * 60;

describe("task reminders", () => {
  it("are due from 10 minutes before the start until it starts", () => {
    const task = daily(five);
    expect(bodies(task, at("16:49"))).toEqual([]);
    expect(bodies(task, at("16:50"))).toEqual([
      "Starts in 10 minutes, at 5 PM",
    ]);
    expect(bodies(task, at("16:59"))).toEqual(["Starts in 1 minute, at 5 PM"]);
    expect(bodies(task, at("17:00"))).toEqual([]);
  });

  it("keep one key while due, and get a new one each day or when moved", () => {
    const key = (task: Task, now: Date) => dueTasks([task], LAHORE, now)[0].key;
    const first = key(daily(five), at("16:50"));
    expect(key(daily(five), at("16:55"))).toBe(first);
    expect(key(daily(five), at("16:50", "28"))).not.toBe(first);
    expect(key(daily(five + 5), at("16:55"))).not.toBe(first);
  });

  it("come on the day of a one-time task, or on today when it is late", () => {
    const once = (date: string): Task => ({
      ...createTask("once", "Report", "report", "", date),
      start: five,
      end: five + 60,
    });
    const soon = ["Starts in 10 minutes, at 5 PM"];
    expect(bodies(once("2026-12-27"), at("16:50"))).toEqual(soon);
    expect(bodies(once("2026-12-24"), at("16:50"))).toEqual(soon);
    expect(bodies(once("2026-12-28"), at("16:50"))).toEqual([]);
    const finished = toggleDone(once("2026-12-27"), sunday);
    expect(bodies(finished, at("16:50"))).toEqual([]);
  });

  it("follow the device's time zone", () => {
    // 4:50 PM in Lahore is 3:50 PM in Dubai.
    expect(bodies(daily(five), at("16:50"), "Asia/Dubai")).toEqual([]);
    expect(bodies(daily(16 * 60), at("16:50"), "Asia/Dubai")).toEqual([
      "Starts in 10 minutes, at 4 PM",
    ]);
  });

  it("reach back over midnight", () => {
    expect(bodies(daily(5), at("23:55"))).toEqual([
      "Starts in 10 minutes, at 12:05 AM",
    ]);
  });

  it("leave out tasks with no time, ticked off or skipped", () => {
    const now = at("16:50");
    expect(bodies(daily(null), now)).toEqual([]);
    expect(bodies(toggleDone(daily(five), sunday), now)).toEqual([]);
    expect(bodies(skipOnce(daily(five), sunday), now)).toEqual([]);
  });

  it("use the changed time on a day with a one-off change", () => {
    const moved = setTimesOnce(daily(five), sunday, {
      day: null,
      start: 18 * 60,
      end: 19 * 60,
    });
    expect(bodies(moved, at("16:50"))).toEqual([]);
    expect(bodies(moved, at("17:50"))).toHaveLength(1);
    expect(bodies(moved, at("16:50", "28"))).toHaveLength(1);
  });

  it("only come on the right day for weekly tasks", () => {
    const weekly: Task = { ...daily(five), kind: "weekly", day: 0 };
    expect(bodies(weekly, at("16:50"))).toHaveLength(1);
    expect(bodies(weekly, at("16:50", "28"))).toEqual([]);
  });
});

describe("prayer reminders", () => {
  it.each(["lahore", "dubai"] as const)("cover all five in %s", (city) => {
    const place = CITIES[city];
    const names: string[] = [];
    // Every minute of the day there.
    const start = Date.parse(
      `2026-12-27T00:00:00${city === "lahore" ? "+05:00" : "+04:00"}`,
    );
    for (let m = 0; m < 1440; m++) {
      for (const due of duePrayers(place, new Date(start + m * 60_000))) {
        if (due.minutesLeft !== 10) continue;
        names.push(due.title);
        const prayer = prayersOn(sunday, place).find(
          (p) => p.name === due.title,
        );
        expect(m).toBe(prayer!.minutes - 10);
      }
    }
    expect(names).toEqual(["Fajr", "Zuhr", "Asr", "Maghrib", "Isha"]);
  });
});
