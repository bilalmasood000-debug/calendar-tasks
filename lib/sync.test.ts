import { describe, expect, it } from "vitest";
import {
  diff,
  enqueue,
  fromRow,
  settle,
  toRow,
  withQueue,
  type Queue,
} from "./sync";
import { createTask, type Task } from "./tasks";

const make = (id: string, change: Partial<Task> = {}): Task => ({
  ...createTask("daily", `Task ${id}`, id, `2026-01-01T00:00:0${id}.000Z`),
  ...change,
});
const [a, b] = [make("1"), make("2")];

describe("finding changes", () => {
  it("sends only the fields that changed", () => {
    const edited = { ...a, title: "New", done: ["2026-12-27"] };
    expect(diff([a, b], [edited, b])).toEqual([
      {
        type: "patch",
        id: "1",
        fields: { title: "New", done: ["2026-12-27"] },
      },
    ]);
    expect(diff([a], [{ ...a }])).toEqual([]);
  });
  it("spots new and deleted tasks", () => {
    expect(diff([a], [b])).toEqual([
      { type: "put", task: b },
      { type: "delete", id: "1" },
    ]);
  });
});

describe("the queue", () => {
  const title = { type: "patch", id: "1", fields: { title: "New" } } as const;
  it("merges edits to the same task", () => {
    const day = { type: "patch", id: "1", fields: { day: 2 } } as const;
    expect(enqueue({}, [title, day])).toEqual({
      "1": { type: "patch", id: "1", fields: { title: "New", day: 2 } },
    });
    expect(enqueue({}, [{ type: "put", task: a }, title])).toEqual({
      "1": { type: "put", task: { ...a, title: "New" } },
    });
  });
  it("turns an undone delete back into the whole task", () => {
    const queue = enqueue({}, [{ type: "delete", id: "1" }]);
    expect(enqueue(queue, [{ type: "put", task: a }])).toEqual({
      "1": { type: "put", task: a },
    });
  });
  it("keeps an edit made while the last one was being sent", () => {
    const sent = enqueue({}, [title]);
    const newer = enqueue(sent, [{ ...title, fields: { title: "Newer" } }]);
    expect(settle(newer, "1", sent["1"])).toEqual(newer);
    expect(settle(sent, "1", title)).toEqual({});
  });
});

describe("reading from the database", () => {
  it("puts unsent changes on top, in the order tasks were added", () => {
    const c = make("0");
    const queue: Queue = {
      "0": { type: "put", task: c },
      "1": { type: "patch", id: "1", fields: { title: "New" } },
      "2": { type: "delete", id: "2" },
      "9": { type: "patch", id: "9", fields: { title: "Deleted elsewhere" } },
    };
    expect(withQueue([a, b], queue)).toEqual([c, { ...a, title: "New" }]);
  });
  it("converts there and back", () => {
    const task = make("3", { start: 540, end: 600, done: ["2026-12-27"] });
    const { id, ...fields } = task;
    const row = {
      ...toRow(fields),
      id,
      created_at: "2026-01-01T00:00:03+00:00",
    };
    expect(fromRow(row)).toEqual(task);
    expect(() => fromRow({ ...row, kind: "yearly" })).toThrow();
  });
});
