// Runs on Supabase, once a minute. Finds what starts in the next 10 minutes
// and sends each reminder once to each device that asked for it.

import { createClient } from "@supabase/supabase-js";
import { generateRequestDetails, generateVAPIDKeys } from "web-push";
import type { Place } from "../../../lib/prayers.ts";
import { duePrayers, dueTasks, type Reminder } from "../../../lib/reminders.ts";
import { fromRow, SELECT } from "../../../lib/sync.ts";

type Device = {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  tasks: boolean;
  prayers: boolean;
  time_zone: string;
  place: Place | null;
  app_url: string;
  confirmed: boolean;
};
type Keys = { publicKey: string; privateKey: string };

const url = Deno.env.get("SUPABASE_URL")!;
const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
const db = createClient(
  url,
  secretKeys.default ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } },
);

/** Unwraps a database reply, or stops this run. */
function must<T>({ data, error }: { data: T; error: unknown }): T {
  if (error) throw error;
  return data;
}

async function readKeys() {
  const row = must(await db.from("reminder_keys").select("*").single());
  if (!row.private_key) {
    const made = generateVAPIDKeys();
    must(
      await db
        .from("reminder_keys")
        .update({ public_key: made.publicKey, private_key: made.privateKey })
        // Two runs at once must not replace each other's keys.
        .is("private_key", null),
    );
    return must(await db.from("reminder_keys").select("*").single());
  }
  return row;
}

async function remindersFor(device: Device, now: Date): Promise<Reminder[]> {
  const due: Reminder[] = [];
  if (!device.confirmed) {
    due.push({
      key: "test",
      title: "Reminders are on",
      body: "You'll hear from this app 10 minutes ahead.",
      minutesLeft: 60,
    });
  }
  if (device.tasks) {
    const rows = must(
      await db
        .from("tasks")
        .select(SELECT)
        .eq("user_id", device.user_id)
        .not("start_minute", "is", null),
    ) as unknown as Record<string, unknown>[];
    due.push(...dueTasks(rows.map(fromRow), device.time_zone, now));
  }
  if (device.prayers && device.place) {
    due.push(...duePrayers(device.place, now));
  }
  return due;
}

async function send(device: Device, reminder: Reminder, keys: Keys) {
  // Claimed before sending, so a slow run and the next one can't both send it.
  const claim = { device_id: device.id, key: reminder.key };
  const { error: taken } = await db.from("sent_reminders").insert(claim);
  if (taken?.code === "23505") return;
  must({ data: null, error: taken });

  let status = 0;
  let reason = "";
  try {
    const { method, headers, body, endpoint } = generateRequestDetails(
      {
        endpoint: device.endpoint,
        keys: { p256dh: device.p256dh, auth: device.auth },
      },
      // The format that iPhones can show without running any code.
      JSON.stringify({
        web_push: 8030,
        notification: {
          title: reminder.title,
          body: reminder.body,
          tag: reminder.key,
          navigate: device.app_url,
        },
      }),
      {
        vapidDetails: { subject: url, ...keys },
        // Useless once the task has started, so it is dropped then.
        TTL: reminder.minutesLeft * 60,
        urgency: "high",
      },
    );
    const reply = await fetch(endpoint, {
      method,
      headers,
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(10_000),
    });
    status = reply.status;
    reason = (await reply.text()).slice(0, 200);
  } catch (error) {
    reason = String(error);
  }

  if (status >= 200 && status < 300) {
    if (reminder.key === "test") {
      must(
        await db
          .from("reminder_devices")
          .update({ confirmed: true })
          .eq("id", device.id),
      );
    }
    return;
  }
  console.error("Not sent", { device: device.id, status, reason });
  if (status === 404 || status === 410) {
    // The app was removed from that device, or notifications were turned off.
    await db.from("reminder_devices").delete().eq("id", device.id);
  } else {
    // Free it up, so that the next run tries again.
    await db.from("sent_reminders").delete().match(claim);
  }
}

Deno.serve(async (request) => {
  const { schedule_secret, public_key, private_key } = await readKeys();
  if (request.headers.get("x-schedule-secret") !== schedule_secret) {
    return new Response("Not allowed", { status: 401 });
  }
  const keys = { publicKey: public_key, privateKey: private_key };
  const now = new Date();
  const devices = must(
    await db.from("reminder_devices").select("*"),
  ) as Device[];

  const results = await Promise.allSettled(
    devices.map(async (device) => {
      const due = await remindersFor(device, now);
      await Promise.all(due.map((reminder) => send(device, reminder, keys)));
    }),
  );
  // One device's trouble must not stop the others.
  for (const result of results) {
    if (result.status === "rejected") console.error(result.reason);
  }
  return new Response("OK");
});
