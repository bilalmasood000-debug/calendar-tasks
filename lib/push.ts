"use client";

// Reminders on this device. The browser gives us an address to send them to,
// and the database keeps it with this device's settings.

import { useEffect } from "react";
import { usePlace } from "./place-store";
import type { Place } from "./prayers";
import { getSupabase } from "./supabase";

export type Choice = { tasks: boolean; prayers: boolean };
export type Support = "ready" | "add-to-home-screen" | "blocked" | "none";

const OFF: Choice = { tasks: false, prayers: false };
const OFFLINE =
  "Can't reach your account. Check your connection and try again.";

export function pushSupport(): Support {
  if (
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  ) {
    return Notification.permission === "denied" ? "blocked" : "ready";
  }
  // Newer iPads call themselves a Mac, but Macs have no touch screen.
  const isApplePhone =
    /iPhone|iPad/.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const isInstalled = window.matchMedia("(display-mode: standalone)").matches;
  return isApplePhone && !isInstalled ? "add-to-home-screen" : "none";
}

async function currentSubscription(): Promise<PushSubscription | null> {
  if (pushSupport() === "none" || !("serviceWorker" in navigator)) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager?.getSubscription()) ?? null;
}

const devices = () => getSupabase().from("reminder_devices");

const whereabouts = (place: Place | null) => ({
  time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  // About 1 km is close enough for prayer times, so nothing finer is stored.
  place: place && {
    ...place,
    latitude: Number(place.latitude.toFixed(2)),
    longitude: Number(place.longitude.toFixed(2)),
  },
});

export async function readChoice(): Promise<Choice> {
  const subscription = await currentSubscription();
  if (!subscription) return OFF;
  const { data, error } = await devices()
    .select("tasks,prayers")
    .eq("endpoint", subscription.endpoint)
    .maybeSingle();
  if (error) throw new Error(OFFLINE);
  return data ?? OFF;
}

async function subscribe(): Promise<PushSubscription> {
  const { data, error } = await getSupabase()
    .from("reminder_keys")
    .select("public_key")
    .single();
  if (error || !data.public_key) throw new Error(OFFLINE);
  await navigator.serviceWorker.register("/sw.js");
  const { pushManager } = await navigator.serviceWorker.ready;
  // Start clean, in case someone else used this device before.
  await (await pushManager.getSubscription())?.unsubscribe();
  return pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: bytes(data.public_key),
  });
}

function bytes(base64url: string) {
  const text = atob(base64url.replaceAll("-", "+").replaceAll("_", "/"));
  return Uint8Array.from(text, (c) => c.charCodeAt(0));
}

/** Call this straight from a tap: iPhones only allow asking then. */
export async function saveChoice(
  choice: Choice,
  place: Place | null,
): Promise<void> {
  if (!choice.tasks && !choice.prayers) return stopReminders();
  if ((await Notification.requestPermission()) !== "granted") {
    throw new Error("Notifications weren't allowed on this device.");
  }
  const existing = await currentSubscription();
  if (existing) {
    const { data, error } = await devices()
      .update({ ...choice, ...whereabouts(place) })
      .eq("endpoint", existing.endpoint)
      .select("id");
    if (error) throw new Error(OFFLINE);
    if (data.length) return;
  }
  const subscription = await subscribe();
  const { endpoint, keys } = subscription.toJSON();
  const { error } = await devices().insert({
    ...choice,
    ...whereabouts(place),
    endpoint,
    p256dh: keys?.p256dh,
    auth: keys?.auth,
    app_url: window.location.origin,
  });
  if (error) {
    await subscription.unsubscribe();
    throw new Error("Reminders couldn't be turned on. Try again.");
  }
}

/** Without a subscription, anything still sent here is refused. */
export async function unsubscribe() {
  try {
    await (await currentSubscription())?.unsubscribe();
  } catch {
    // Nothing was subscribed, or the browser is offline.
  }
}

export async function stopReminders() {
  const subscription = await currentSubscription().catch(() => null);
  if (!subscription) return;
  await devices().delete().eq("endpoint", subscription.endpoint);
  await unsubscribe();
}

/** Keeps reminders right after a trip, once the app is opened there. */
export function useReminderPlace(signedIn: boolean) {
  const { place } = usePlace();
  const latest = JSON.stringify(whereabouts(place));
  useEffect(() => {
    if (!signedIn) return;
    void currentSubscription()
      .then(async (subscription) => {
        if (!subscription) return;
        await devices()
          .update(JSON.parse(latest))
          .eq("endpoint", subscription.endpoint);
      })
      .catch(() => {
        // Tried again the next time the app opens.
      });
  }, [signedIn, latest]);
}
