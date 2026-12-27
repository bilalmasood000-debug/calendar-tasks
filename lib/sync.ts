// Works out what to send to the database. Plain functions with no network.
//
// Changes wait in a queue, one entry per task, until the database has them.
// Only the changed fields are sent, so ticking a task off on the phone doesn't
// undo a description written on the Mac.

import { isTask, type Task } from "./tasks.ts";

export type Fields = Partial<Omit<Task, "id">>;
export type Change =
  | { type: "put"; task: Task }
  | { type: "patch"; id: string; fields: Fields }
  | { type: "delete"; id: string };
export type Queue = Record<string, Change>;

const FIELDS = [
  "kind",
  "title",
  "description",
  "day",
  "date",
  "goal",
  "measure",
  "start",
  "end",
  "done",
  "changes",
  "createdAt",
] as const satisfies readonly (keyof Fields)[];

const same = (a: unknown, b: unknown) =>
  a === b || JSON.stringify(a) === JSON.stringify(b);

/** What changed between two versions of the list. */
export function diff(before: Task[], after: Task[]): Change[] {
  const old = new Map(before.map((t) => [t.id, t]));
  const changes: Change[] = [];
  for (const task of after) {
    const previous = old.get(task.id);
    old.delete(task.id);
    if (!previous) {
      changes.push({ type: "put", task });
    } else if (previous !== task) {
      const changed = FIELDS.filter((f) => !same(previous[f], task[f]));
      if (!changed.length) continue;
      const fields = Object.fromEntries(changed.map((f) => [f, task[f]]));
      changes.push({ type: "patch", id: task.id, fields });
    }
  }
  for (const id of old.keys()) changes.push({ type: "delete", id });
  return changes;
}

/** Adds changes to the queue, merging with what already waits for that task. */
export function enqueue(queue: Queue, changes: Change[]): Queue {
  const next = { ...queue };
  for (const change of changes) {
    if (change.type !== "patch") {
      next[change.type === "put" ? change.task.id : change.id] = change;
      continue;
    }
    const waiting = next[change.id];
    if (waiting?.type === "put") {
      const task = { ...waiting.task, ...change.fields };
      next[change.id] = { type: "put", task };
    } else if (waiting?.type === "patch") {
      const fields = { ...waiting.fields, ...change.fields };
      next[change.id] = { ...change, fields };
    } else next[change.id] = change;
  }
  return next;
}

/** Drops a change once it is saved, unless a newer one replaced it. */
export function settle(queue: Queue, id: string, sent: Change): Queue {
  if (!same(queue[id], sent)) return queue;
  const next = { ...queue };
  delete next[id];
  return next;
}

/** The database's list, with changes that haven't been sent yet on top. */
export function withQueue(tasks: Task[], queue: Queue): Task[] {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  for (const [id, change] of Object.entries(queue)) {
    const task = byId.get(id);
    if (change.type === "put") byId.set(id, change.task);
    else if (change.type === "delete") byId.delete(id);
    else if (task) byId.set(id, { ...task, ...change.fields });
  }
  return [...byId.values()].sort(
    (a, b) =>
      a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
  );
}

const COLUMNS: Record<keyof Fields, string> = {
  kind: "kind",
  title: "title",
  description: "description",
  day: "day",
  date: "due_date",
  goal: "goal_id",
  measure: "measure",
  start: "start_minute",
  end: "end_minute",
  done: "done",
  changes: "changes",
  createdAt: "created_at",
};

export const SELECT = ["id", ...Object.values(COLUMNS)].join(",");

export function toRow(fields: Fields): Record<string, unknown> {
  return Object.fromEntries(
    FIELDS.filter((f) => f in fields).map((f) => [COLUMNS[f], fields[f]]),
  );
}

export function fromRow(row: Record<string, unknown>): Task {
  const task: Record<string, unknown> = { id: row.id };
  for (const field of FIELDS) task[field] = row[COLUMNS[field]];
  // The database writes times differently from the browser.
  task.createdAt = new Date(String(row.created_at)).toISOString();
  if (!isTask(task)) throw new Error("A saved task has an unexpected format.");
  return task;
}
