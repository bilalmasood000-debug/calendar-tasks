import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase, queryAs } from "./test-database";

const ann = "00000000-0000-4000-8000-00000000000a";
const bob = "00000000-0000-4000-8000-00000000000b";
const task = "10000000-0000-4000-8000-000000000001";
let db: PGlite;

beforeAll(async () => {
  db = await createTestDatabase();
  await db.query("insert into auth.users (id) values ($1), ($2)", [ann, bob]);
  await queryAs(
    db,
    ann,
    "insert into tasks (id, kind, title) values ($1, 'daily', 'Walk')",
    [task],
  );
}, 30_000);

describe("privacy", () => {
  it("gives people their own tasks", async () => {
    const { rows } = await queryAs(db, ann, "select * from tasks");
    expect(rows).toMatchObject([{ title: "Walk", user_id: ann }]);
  });
  it("hides them from everyone else", async () => {
    expect((await queryAs(db, bob, "select * from tasks")).rows).toEqual([]);
    await expect(queryAs(db, null, "select * from tasks")).rejects.toThrow(
      /permission denied/,
    );
  });
  it("stops others changing or deleting them", async () => {
    await queryAs(db, bob, "update tasks set title = 'Hacked'");
    await queryAs(db, bob, "delete from tasks");
    const { rows } = await queryAs(db, ann, "select title from tasks");
    expect(rows).toEqual([{ title: "Walk" }]);
  });
  it("stops people adding or giving tasks to others", async () => {
    const insert =
      "insert into tasks (id, user_id, kind, title) values (gen_random_uuid(), $1, 'daily', 'x')";
    await expect(queryAs(db, bob, insert, [ann])).rejects.toThrow(
      /row-level security/,
    );
    await expect(
      queryAs(db, ann, "update tasks set user_id = $1", [bob]),
    ).rejects.toThrow(/row-level security/);
  });
});

describe("rules", () => {
  it.each([
    ["an empty title", "title = ''"],
    ["a start without an end", "start_minute = 60"],
    ["an end before the start", "start_minute = 60, end_minute = 30"],
    ["a day that doesn't exist", "day = 7"],
    ["a one-time task without a date", "kind = 'once'"],
    ["a daily task with a date", "due_date = '2026-12-31'"],
    ["a goal without a date", "kind = 'goal'"],
    ["a measure on a task", `measure = '{"target": 12}'`],
    ["an unknown kind", "kind = 'yearly'"],
  ])("refuses %s", async (_, change) => {
    await expect(
      queryAs(db, ann, `update tasks set ${change}`),
    ).rejects.toThrow(/check constraint/);
  });
  it("takes a one-time task with a date", async () => {
    const { rows } = await queryAs(
      db,
      ann,
      "insert into tasks (id, kind, title, due_date) values (gen_random_uuid(), 'once', 'Report', '2026-12-31') returning due_date::text",
    );
    expect(rows).toEqual([{ due_date: "2026-12-31" }]);
  });
});
