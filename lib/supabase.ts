import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// The app's Supabase project. Both values are public by design: they end up in
// every visitor's browser, and the database's own rules decide what each
// signed-in person can see. Never put a secret key here.
//
// Set these in .env.local to use another project, or leave them blank there to
// run without one.
const url =
  process.env.NEXT_PUBLIC_SUPABASE_URL ??
  "https://nriomdfqygsfmrundzpc.supabase.co";
const key =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  "sb_publishable_lVboI2977oR9RGp21REzjw_Z-0MwceE";

/** Without a database, the app still works but keeps tasks in the browser. */
export const hasDatabase = Boolean(url && key);

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (!url || !key) throw new Error("The Supabase settings are missing.");
  client ??= createClient(url, key);
  return client;
}
