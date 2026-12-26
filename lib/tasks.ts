// All the task rules live here as plain functions, with no React and no
// storage, so they are easy to test and can be reused by the calendar views.

export type Kind = "daily" | "weekly";

/** A different time, or no task at all, on one day (or in one week). */
export type Change =
  | { skipped: true }
  | { skipped: false; day: number | null; start: number; end: number };

export type Task = {
  id: string;
  kind: Kind;
  title: string;
  description: string;
  /** Weekly tasks only: 0 is Sunday, 6 is Saturday. Null until scheduled. */
  day: number | null;
  /** Minutes after midnight. Start and end are either both set or both null. */
  start: number | null;
  end: number | null;
  /** The days (daily) or weeks (weekly) this was ticked off, as YYYY-MM-DD. */
  done: string[];
  /** One-off changes, under the same keys as `done`. */
  changes: Record<string, Change>;
  /** ISO time. Tasks are listed in the order they were added. */
  createdAt: string;
};

export const TITLE_MAX = 200;
export const DESCRIPTION_MAX = 4000;
export const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
/** The week runs Monday to Sunday. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

const pad = (n: number) => String(n).padStart(2, "0");

/** Local calendar date. toISOString would give the UTC date instead. */
export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function fromDateKey(key: string): Date {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function mondayOf(date: Date): Date {
  const daysSinceMonday = (date.getDay() + 6) % 7;
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() - daysSinceMonday,
  );
}

/** Daily tasks are ticked off per day, weekly tasks per week. */
export function doneKey(kind: Kind, date: Date): string {
  return toDateKey(kind === "daily" ? date : mondayOf(date));
}

export function isDone(task: Task, date: Date): boolean {
  return task.done.includes(doneKey(task.kind, date));
}

export function toggleDone(task: Task, date: Date): Task {
  const key = doneKey(task.kind, date);
  return {
    ...task,
    done: task.done.includes(key)
      ? task.done.filter((k) => k !== key)
      : [...task.done, key],
  };
}

export function createTask(
  kind: Kind,
  title: string,
  id: string,
  createdAt: string,
): Task {
  return {
    id,
    kind,
    title: title.slice(0, TITLE_MAX),
    description: "",
    day: null,
    start: null,
    end: null,
    done: [],
    changes: {},
    createdAt,
  };
}

/** Splits typed or pasted text into one title per non-empty line. */
export function titlesFromText(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function formatTime(minutes: number): string {
  const hour = Math.floor(minutes / 60) % 24;
  const rest = minutes % 60;
  return `${hour % 12 || 12}${rest ? `:${pad(rest)}` : ""} ${hour < 12 ? "AM" : "PM"}`;
}

/** Converts to the HH:MM format that time inputs use. */
export function toTimeInput(minutes: number | null): string {
  if (minutes === null) return "";
  return `${pad(Math.floor(minutes / 60) % 24)}:${pad(minutes % 60)}`;
}

export type Times =
  | { ok: true; start: number | null; end: number | null }
  | { ok: false; error: string };

/** Reads the two time inputs. An end of 00:00 means midnight at day's end. */
export function parseTimes(from: string, to: string): Times {
  if (!from && !to) return { ok: true, start: null, end: null };
  if (!from) return { ok: false, error: "Add a start time." };
  if (!to) return { ok: false, error: "Add an end time." };
  const minutes = (value: string) => {
    const [h, m] = value.split(":").map(Number);
    return h * 60 + m;
  };
  const start = minutes(from);
  const end = minutes(to) || 1440;
  if (end <= start) {
    return { ok: false, error: "The end time must be after the start time." };
  }
  return { ok: true, start, end };
}

export type Group = { label: string; tasks: Task[] };

/** Daily tasks by part of the day, weekly tasks by weekday. Empty groups are dropped. */
export function groupTasks(tasks: Task[], kind: Kind): Group[] {
  const sorted = tasks
    .filter((t) => t.kind === kind)
    .sort((a, b) => (a.start ?? Infinity) - (b.start ?? Infinity) || 0);

  const labelOf = (task: Task): string => {
    if (kind === "weekly") {
      return task.day === null ? "No day yet" : DAY_NAMES[task.day];
    }
    if (task.start === null) return "No time yet";
    if (task.start < 12 * 60) return "Morning";
    return task.start < 17 * 60 ? "Afternoon" : "Evening";
  };

  const order =
    kind === "weekly"
      ? [...WEEK_ORDER.map((d) => DAY_NAMES[d]), "No day yet"]
      : ["Morning", "Afternoon", "Evening", "No time yet"];

  return order
    .map((label) => ({
      label,
      tasks: sorted.filter((t) => labelOf(t) === label),
    }))
    .filter((group) => group.tasks.length > 0);
}

const isInt = (v: unknown, min: number, max: number): v is number =>
  Number.isInteger(v) && (v as number) >= min && (v as number) <= max;

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

function isChange(value: unknown): value is Change {
  if (typeof value !== "object" || value === null) return false;
  const c = value as Record<string, unknown>;
  if (c.skipped === true) return true;
  return (
    c.skipped === false &&
    (c.day === null || isInt(c.day, 0, 6)) &&
    isInt(c.start, 0, 1439) &&
    isInt(c.end, 1, 1440) &&
    c.end > c.start
  );
}

export function isTask(value: unknown): value is Task {
  if (typeof value !== "object" || value === null) return false;
  const t = value as Record<string, unknown>;
  const timesValid =
    (t.start === null && t.end === null) ||
    (isInt(t.start, 0, 1439) && isInt(t.end, 1, 1440) && t.end > t.start);
  return (
    typeof t.id === "string" &&
    (t.kind === "daily" || t.kind === "weekly") &&
    typeof t.title === "string" &&
    typeof t.description === "string" &&
    (t.day === null || isInt(t.day, 0, 6)) &&
    timesValid &&
    Array.isArray(t.done) &&
    t.done.every((k) => typeof k === "string") &&
    typeof t.changes === "object" &&
    t.changes !== null &&
    Object.entries(t.changes).every(
      ([key, change]) => DATE_KEY.test(key) && isChange(change),
    ) &&
    typeof t.createdAt === "string"
  );
}

/** Reads saved tasks. Returns null when the saved text can't be understood. */
export function parseSaved(text: string): Task[] | null {
  try {
    const data: unknown = JSON.parse(text);
    if (!Array.isArray(data)) return null;
    // Tasks saved by the first versions have no changes or creation time.
    const tasks = data.map((task, i) => ({
      changes: {},
      createdAt: new Date(i).toISOString(),
      ...task,
    }));
    return tasks.every(isTask) ? tasks : null;
  } catch {
    return null;
  }
}
