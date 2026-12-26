"use client";

import { useSyncExternalStore } from "react";
import {
  diff,
  enqueue,
  settle,
  withQueue,
  type Change,
  type Queue,
} from "./sync";
import { parseSaved, type Task } from "./tasks";

// The tasks on this device. Signed out, this is the only copy. Signed in, it
// is a copy of the account's tasks, plus a queue of changes still to be sent,
// so the app opens at once and works offline. lib/sync-engine.ts does the
// sending. Nothing else in the app should touch these localStorage keys.

const LOCAL_KEY = "calendar-tasks:v1";
const OWNER_KEY = "calendar-tasks:owner";
const BACKUP_KEY = "calendar-tasks:unreadable";
const accountKey = (owner: string) => `calendar-tasks:account:${owner}`;

export type TaskState = {
  /** The signed-in person's id, or null. */
  owner: string | null;
  tasks: Task[];
  queue: Queue;
  saveFailed: boolean;
};

const EMPTY = { tasks: [], queue: {}, saveFailed: false };

let state: TaskState | null = null;
const listeners = new Set<() => void>();
const editListeners = new Set<() => void>();

function parseTasks(text: string | null): Task[] {
  if (text === null) return [];
  const tasks = parseSaved(text);
  if (tasks) return tasks;
  // Keep a copy, because the next save would overwrite it.
  localStorage.setItem(BACKUP_KEY, text);
  return [];
}

function read(owner: string | null): TaskState {
  try {
    if (!owner) {
      return {
        ...EMPTY,
        owner,
        tasks: parseTasks(localStorage.getItem(LOCAL_KEY)),
      };
    }
    const text = localStorage.getItem(accountKey(owner));
    if (!text) return { ...EMPTY, owner };
    const saved = JSON.parse(text);
    return {
      ...EMPTY,
      owner,
      tasks: parseTasks(JSON.stringify(saved.tasks)),
      queue: saved.queue ?? {},
    };
  } catch {
    return { ...EMPTY, owner, saveFailed: true };
  }
}

function readOwner(): string | null {
  try {
    return localStorage.getItem(OWNER_KEY);
  } catch {
    return null;
  }
}

export function getTaskState(): TaskState {
  state ??= read(readOwner());
  return state;
}

function commit(next: Omit<TaskState, "saveFailed">) {
  const { owner, tasks, queue } = next;
  let saveFailed = false;
  try {
    if (owner) {
      localStorage.setItem(accountKey(owner), JSON.stringify({ tasks, queue }));
    } else localStorage.setItem(LOCAL_KEY, JSON.stringify(tasks));
  } catch {
    saveFailed = true;
  }
  state = { ...next, saveFailed };
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  // Another tab changed the tasks: show its version here too.
  const onStorage = (event: StorageEvent) => {
    const { owner } = getTaskState();
    const mine = owner ? accountKey(owner) : LOCAL_KEY;
    if (event.key !== null && event.key !== mine) return;
    state = read(owner);
    listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Null while the page is rendered on the server, where there is no storage. */
export function useTasks(): TaskState | null {
  return useSyncExternalStore(subscribe, getTaskState, () => null);
}

export function updateTasks(change: (tasks: Task[]) => Task[]) {
  const { owner, tasks, queue } = getTaskState();
  const next = change(tasks);
  commit({
    owner,
    tasks: next,
    queue: owner ? enqueue(queue, diff(tasks, next)) : queue,
  });
  if (owner) editListeners.forEach((listener) => listener());
}

/** Calls back after each change that has to be sent to the account. */
export function onEdit(listener: () => void) {
  editListeners.add(listener);
  return () => {
    editListeners.delete(listener);
  };
}

/** Switches to an account. Tasks made while signed out move into it. */
export function openAccount(owner: string) {
  if (getTaskState().owner === owner) return;
  const account = read(owner);
  const local = read(null).tasks;
  const added: Change[] = local.map((task) => ({ type: "put", task }));
  const queue = enqueue(account.queue, added);
  commit({ owner, tasks: withQueue(account.tasks, queue), queue });
  if (state?.saveFailed) return;
  localStorage.setItem(OWNER_KEY, owner);
  localStorage.removeItem(LOCAL_KEY);
}

/** Goes back to this device's own list. The account's copy stays for later. */
export function closeAccount() {
  if (!getTaskState().owner) return;
  try {
    localStorage.removeItem(OWNER_KEY);
  } catch {
    // Storage is blocked, so there was nothing to remove.
  }
  state = read(null);
  listeners.forEach((listener) => listener());
}

/** Removes an account's tasks from this device, once it is closed. */
export function forgetAccount(owner: string) {
  try {
    localStorage.removeItem(accountKey(owner));
  } catch {
    // Storage is blocked, so there was no copy.
  }
}

/** The database has this change now. */
export function markSent(owner: string, id: string, sent: Change) {
  const current = getTaskState();
  if (current.owner !== owner) return;
  commit({ ...current, queue: settle(current.queue, id, sent) });
}

/** Shows what the database has, keeping changes that are still waiting. */
export function receive(owner: string, fromDatabase: Task[]) {
  const current = getTaskState();
  if (current.owner !== owner) return;
  const tasks = withQueue(fromDatabase, current.queue);
  if (JSON.stringify(tasks) === JSON.stringify(current.tasks)) return;
  commit({ ...current, tasks });
}
