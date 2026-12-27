import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

/** A real Postgres in memory, with the parts of Supabase our tables rely on. */
export async function createTestDatabase(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.user_id', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated, service_role;
    -- Older Supabase projects do this, so the migration has to undo it.
    alter default privileges in schema public grant all on tables to anon, authenticated;
  `);
  const folder = new URL("./migrations/", import.meta.url);
  const files = readdirSync(folder)
    // The schedule needs extensions that only the real database has.
    .filter((name) => !name.endsWith("_schedule.sql"))
    .sort();
  for (const name of files) {
    await db.exec(readFileSync(new URL(name, folder), "utf8"));
  }
  return db;
}

/** Runs one statement the way Supabase would for that person. */
export function queryAs(
  db: PGlite,
  userId: string | null,
  sql: string,
  values: unknown[] = [],
) {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.user_id', $1, true)", [
      userId ?? "",
    ]);
    await tx.exec(`set local role ${userId ? "authenticated" : "anon"}`);
    return tx.query<Record<string, unknown>>(sql, values);
  });
}
