import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Both values are public by design. The database's own rules decide what each
// signed-in person can see. Never put a secret key in a NEXT_PUBLIC_ variable.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** Without the two settings, the app still works but keeps tasks in the browser. */
export const hasDatabase = Boolean(url && key);

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (!url || !key) throw new Error("The Supabase settings are missing.");
  client ??= createClient(url, key);
  return client;
}
