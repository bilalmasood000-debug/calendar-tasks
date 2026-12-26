"use client";

import { useSyncExternalStore } from "react";
import { parseSaved, toDateKey, type Task } from "./tasks";

// Tasks are kept in this browser only. Step 5 of the plan replaces this file
// with a database, so nothing else in the app should touch localStorage.

const KEY = "calendar-tasks:v1";
const BACKUP_KEY = "calendar-tasks:unreadable";
const NO_TASKS: Task[] = [];

type Snapshot = { tasks: Task[]; saveFailed: boolean };

let snapshot: Snapshot | null = null;
const listeners = new Set<() => void>();

function read(): Snapshot {
  try {
    const text = localStorage.getItem(KEY);
    if (text === null) return { tasks: NO_TASKS, saveFailed: false };
    const tasks = parseSaved(text);
    if (tasks) return { tasks, saveFailed: false };
    // Keep a copy, because the next save would overwrite it.
    localStorage.setItem(BACKUP_KEY, text);
    return { tasks: NO_TASKS, saveFailed: false };
  } catch {
    return { tasks: NO_TASKS, saveFailed: true };
  }
}

function getSnapshot(): Snapshot {
  snapshot ??= read();
  return snapshot;
}

function subscribe(listener: () => void) {
  // Another tab changed the tasks: show its version here too.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== KEY && event.key !== null) return;
    snapshot = read();
    listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function updateTasks(change: (tasks: Task[]) => Task[]) {
  const tasks = change(getSnapshot().tasks);
  let saveFailed = false;
  try {
    localStorage.setItem(KEY, JSON.stringify(tasks));
  } catch {
    saveFailed = true;
  }
  snapshot = { tasks, saveFailed };
  listeners.forEach((listener) => listener());
}

/** Null while the page is rendered on the server, where there is no storage. */
export function useTasks(): Snapshot | null {
  return useSyncExternalStore(subscribe, getSnapshot, () => null);
}

function subscribeToDate(listener: () => void) {
  const timer = setInterval(listener, 30_000);
  document.addEventListener("visibilitychange", listener);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", listener);
  };
}

/** Today as YYYY-MM-DD. Changes by itself when midnight passes. */
export function useTodayKey(): string | null {
  return useSyncExternalStore(
    subscribeToDate,
    () => toDateKey(new Date()),
    () => null,
  );
}
