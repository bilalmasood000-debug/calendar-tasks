"use client";

import { useSyncExternalStore } from "react";
import { toDateKey } from "./tasks";

function subscribe(listener: () => void) {
  const timer = setInterval(listener, 15_000);
  document.addEventListener("visibilitychange", listener);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", listener);
  };
}

export function minutesNow(): number {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

/** Today as YYYY-MM-DD. Changes by itself when midnight passes. */
export function useTodayKey(): string | null {
  return useSyncExternalStore(
    subscribe,
    () => toDateKey(new Date()),
    () => null,
  );
}

/** Minutes after midnight, for the red "now" line. */
export function useMinutesNow(): number {
  return useSyncExternalStore(subscribe, minutesNow, () => 0);
}
