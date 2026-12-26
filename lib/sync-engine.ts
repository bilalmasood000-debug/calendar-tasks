"use client";

import { useSyncExternalStore } from "react";
import { getSupabase } from "./supabase";
import { SELECT, fromRow, toRow, type Change } from "./sync";
import { getTaskState, markSent, onEdit, receive } from "./task-store";
import type { Task } from "./tasks";

export type SyncStatus =
  | { state: "idle" }
  | { state: "saving" }
  | { state: "saved" }
  /** Will try again by itself. */
  | { state: "offline" }
  | { state: "problem"; message: string };

const EDIT_DELAY = 700;
const CHECK_EVERY = 45_000;
const PAGE = 1000;

let status: SyncStatus = { state: "idle" };
const listeners = new Set<() => void>();

function setStatus(next: SyncStatus) {
  status = next;
  listeners.forEach((listener) => listener());
}

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => status,
    () => status,
  );
}

class Unreachable extends Error {}

type Reply = { error: { message: string } | null; status: number };

function check({ error, status: code }: Reply) {
  if (!error) return;
  if (code === 0 || code === 429 || code >= 500) throw new Unreachable();
  throw new Error(error.message);
}

async function send(change: Change) {
  const table = getSupabase().from("tasks");
  if (change.type === "put") {
    const { id, ...fields } = change.task;
    check(await table.upsert({ id, ...toRow(fields) }));
  } else if (change.type === "patch") {
    check(await table.update(toRow(change.fields)).eq("id", change.id));
  } else check(await table.delete().eq("id", change.id));
}

async function fetchAll(): Promise<Task[]> {
  const tasks: Task[] = [];
  for (;;) {
    const reply = await getSupabase()
      .from("tasks")
      .select(SELECT)
      .order("created_at")
      .order("id")
      .range(tasks.length, tasks.length + PAGE - 1);
    check(reply);
    const rows = (reply.data ?? []) as unknown as Record<string, unknown>[];
    tasks.push(...rows.map(fromRow));
    if (rows.length < PAGE) return tasks;
  }
}

/** Sends what's waiting, then reads the account's latest tasks. */
async function syncOnce() {
  const { owner, queue } = getTaskState();
  if (!owner) return setStatus({ state: "idle" });

  const waiting = Object.entries(queue);
  if (waiting.length) setStatus({ state: "saving" });
  let problem: string | null = null;
  try {
    const { data, error } = await getSupabase().auth.getSession();
    if (error) throw new Unreachable();
    // Signed out, or another account: that person's queue isn't ours to send.
    if (data.session?.user.id !== owner) return setStatus({ state: "idle" });

    for (const [id, change] of waiting) {
      try {
        await send(change);
        markSent(owner, id, change);
      } catch (e) {
        if (e instanceof Unreachable) throw e;
        // One refused change shouldn't hold up the others. It stays queued.
        problem = e instanceof Error ? e.message : String(e);
      }
    }
    receive(owner, await fetchAll());
    setStatus(
      problem ? { state: "problem", message: problem } : { state: "saved" },
    );
  } catch (e) {
    setStatus(
      e instanceof Unreachable
        ? { state: "offline" }
        : {
            state: "problem",
            message: e instanceof Error ? e.message : String(e),
          },
    );
  }
}

let running: Promise<void> | null = null;
let again = false;

/** One sync at a time, so an old answer can't replace a newer change. */
export function syncNow(): Promise<void> {
  again = true;
  running ??= (async () => {
    while (again) {
      again = false;
      await syncOnce();
    }
  })().finally(() => {
    running = null;
  });
  return running;
}

/** Keeps syncing while the app is open. Returns a function that stops it. */
export function startSync() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const now = () => {
    clearTimeout(timer);
    void syncNow();
  };
  const stopEdits = onEdit(() => {
    clearTimeout(timer);
    timer = setTimeout(now, EDIT_DELAY);
  });
  // Coming back shows changes from other devices. Leaving sends the last edits.
  document.addEventListener("visibilitychange", now);
  window.addEventListener("online", now);
  const interval = setInterval(() => {
    if (document.visibilityState === "visible") now();
  }, CHECK_EVERY);

  return () => {
    stopEdits();
    clearTimeout(timer);
    clearInterval(interval);
    document.removeEventListener("visibilitychange", now);
    window.removeEventListener("online", now);
  };
}
