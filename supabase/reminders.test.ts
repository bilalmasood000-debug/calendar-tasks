import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase, queryAs } from "./test-database";

const ann = "00000000-0000-4000-8000-00000000000a";
const bob = "00000000-0000-4000-8000-00000000000b";
const apple = "https://web.push.apple.com/abc";
let db: PGlite;

const add = (person: string | null, endpoint: string) =>
  queryAs(
    db,
    person,
    `insert into reminder_devices (endpoint, p256dh, auth, time_zone, app_url)
     values ($1, 'k', 'a', 'Asia/Karachi', 'https://example.com')`,
    [endpoint],
  );

beforeAll(async () => {
  db = await createTestDatabase();
  await db.query("insert into auth.users (id) values ($1), ($2)", [ann, bob]);
  await add(ann, apple);
}, 30_000);

describe("reminder devices", () => {
  it("can only be seen, changed and removed by their owner", async () => {
    const all = "select endpoint from reminder_devices";
    expect((await queryAs(db, bob, all)).rows).toEqual([]);
    await queryAs(db, bob, "update reminder_devices set tasks = true");
    await queryAs(db, bob, "delete from reminder_devices");
    const { rows } = await queryAs(
      db,
      ann,
      "select endpoint, tasks from reminder_devices",
    );
    expect(rows).toEqual([{ endpoint: apple, tasks: false }]);
    await expect(queryAs(db, null, all)).rejects.toThrow(/permission denied/);
  });

  it.each([
    "http://web.push.apple.com/abc",
    "https://example.com/abc",
    "https://push.apple.com.example.com/abc",
    "https://example.com/https://web.push.apple.com/abc",
    "https://evilpush.apple.com.evil/abc",
  ])("refuse to send to %s", async (endpoint) => {
    await expect(add(ann, endpoint)).rejects.toThrow(/check constraint/);
  });
});

describe("the sender's own tables", () => {
  it("show people the public key only", async () => {
    const { rows } = await queryAs(
      db,
      ann,
      "select public_key from reminder_keys",
    );
    expect(rows).toHaveLength(1);
    for (const column of ["private_key", "schedule_secret", "*"]) {
      await expect(
        queryAs(db, ann, `select ${column} from reminder_keys`),
      ).rejects.toThrow(/permission denied/);
    }
    await expect(
      queryAs(db, null, "select public_key from reminder_keys"),
    ).rejects.toThrow(/permission denied/);
    await expect(
      queryAs(db, ann, "update reminder_keys set public_key = 'x'"),
    ).rejects.toThrow(/permission denied/);
  });

  it("hide what was sent", async () => {
    await expect(
      queryAs(db, ann, "select * from sent_reminders"),
    ).rejects.toThrow(/permission denied/);
  });
});
