"use client";

import { useSyncExternalStore } from "react";
import { useTimeZone } from "./clock";
import { CITIES, cityForTimeZone, type CityId, type Place } from "./prayers";

const KEY = "calendar-tasks:place";

/** "auto" follows the time zone. "here" is an exact location from the browser. */
export type PlaceSetting =
  | { mode: "auto" }
  | { mode: "off" }
  | { mode: "city"; city: CityId }
  | { mode: "here"; latitude: number; longitude: number };

const AUTO: PlaceSetting = { mode: "auto" };
let setting: PlaceSetting | null = null;
const listeners = new Set<() => void>();

function parse(text: string | null): PlaceSetting {
  if (!text) return AUTO;
  try {
    const value = JSON.parse(text);
    if (value?.mode === "off") return { mode: "off" };
    if (value?.mode === "city" && Object.hasOwn(CITIES, value.city)) {
      return { mode: "city", city: value.city };
    }
    if (
      value?.mode === "here" &&
      Math.abs(value.latitude) <= 90 &&
      Math.abs(value.longitude) <= 180
    ) {
      const { latitude, longitude } = value;
      return { mode: "here", latitude, longitude };
    }
  } catch {
    // Unreadable: fall back to automatic.
  }
  return AUTO;
}

function getSnapshot(): PlaceSetting {
  if (!setting) {
    try {
      setting = parse(localStorage.getItem(KEY));
    } catch {
      setting = AUTO;
    }
  }
  return setting;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setPlace(next: PlaceSetting) {
  setting = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Still works until the page is closed.
  }
  listeners.forEach((listener) => listener());
}

/** Asks the browser where we are. Resolves to false if it can't or won't say. */
export function locate(): Promise<boolean> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(false);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const { latitude, longitude } = coords;
        setPlace({ mode: "here", latitude, longitude });
        resolve(true);
      },
      () => resolve(false),
      { timeout: 15_000, maximumAge: 10 * 60_000 },
    );
  });
}

export function usePlace(): { setting: PlaceSetting; place: Place | null } {
  const current = useSyncExternalStore(subscribe, getSnapshot, () => AUTO);
  const timeZone = useTimeZone();

  let place: Place | null = null;
  if (current.mode === "city") place = CITIES[current.city];
  if (current.mode === "here") {
    const { latitude, longitude } = current;
    place = { name: "your location", latitude, longitude, timeZone };
  }
  if (current.mode === "auto") {
    const city = cityForTimeZone(timeZone);
    place = city && CITIES[city];
  }
  return { setting: current, place };
}
