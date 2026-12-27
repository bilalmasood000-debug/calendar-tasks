"use client";

import type { AuthError, Session } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import { stopReminders, unsubscribe } from "./push";
import { getSupabase, hasDatabase } from "./supabase";
import { startSync, syncNow } from "./sync-engine";
import {
  closeAccount,
  forgetAccount,
  getTaskState,
  openAccount,
} from "./task-store";

export type Auth = {
  /** "off" means this copy of the app has no database set up. */
  status: "off" | "loading" | "signed-out" | "signed-in";
  email: string | null;
  /** They opened a password reset link and have to choose a new one. */
  resetting: boolean;
};

const START: Auth = {
  status: hasDatabase ? "loading" : "off",
  email: null,
  resetting: false,
};
let auth = START;
const listeners = new Set<() => void>();

function setAuth(change: Partial<Auth>) {
  auth = { ...auth, ...change };
  listeners.forEach((listener) => listener());
}

export function useAuth(): Auth {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => auth,
    () => START,
  );
}

function signedIn(session: Session) {
  setAuth({ status: "signed-in", email: session.user.email ?? null });
  openAccount(session.user.id);
  void syncNow();
}

/** Follows sign-ins and sign-outs, here and in other tabs. */
export function startAuth() {
  if (!hasDatabase) return () => {};
  const supabase = getSupabase();
  const stopSync = startSync();

  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    // Supabase calls can't be made inside this callback, so step outside it.
    setTimeout(() => {
      if (event === "PASSWORD_RECOVERY") setAuth({ resetting: true });
      if (session) return signedIn(session);
      if (event === "SIGNED_OUT") {
        // Unsent changes stay on this device until the same person returns.
        closeAccount();
        void unsubscribe();
        setAuth({ status: "signed-out", email: null, resetting: false });
      }
    }, 0);
  });

  void supabase.auth.getSession().then(({ data: { session }, error }) => {
    if (session) return;
    // Opened offline after a while away: still signed in, just can't check.
    if (error && getTaskState().owner) return setAuth({ status: "signed-in" });
    closeAccount();
    setAuth({ status: "signed-out", email: null });
  });

  return () => {
    data.subscription.unsubscribe();
    stopSync();
  };
}

const MESSAGES: Record<string, string> = {
  invalid_credentials: "That email and password don't match an account.",
  email_not_confirmed:
    "Open the link we emailed you to confirm your address, then sign in.",
  user_already_exists: "You already have an account. Sign in instead.",
  weak_password: "Choose a longer password, with at least 8 characters.",
  same_password: "Choose a password you haven't used here before.",
  over_email_send_rate_limit:
    "Too many emails were sent. Wait an hour, then try again.",
  email_address_not_authorized:
    "This app can't send email to that address yet.",
  signup_disabled: "New accounts are turned off for this app.",
};

/** What to show the person, or null if it worked. */
function explain(error: AuthError | null): string | null {
  if (!error) return null;
  if (error.name === "AuthRetryableFetchError") {
    return "Can't reach the server. Check your connection and try again.";
  }
  return MESSAGES[error.code ?? ""] ?? error.message;
}

export async function signIn(email: string, password: string) {
  const { error } = await getSupabase().auth.signInWithPassword({
    email,
    password,
  });
  return explain(error);
}

export async function signUp(email: string, password: string) {
  const { data, error } = await getSupabase().auth.signUp({
    email,
    password,
    options: { emailRedirectTo: window.location.origin },
  });
  return { error: explain(error), needsConfirmation: !error && !data.session };
}

export async function sendReset(email: string) {
  const { error } = await getSupabase().auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin,
  });
  return explain(error);
}

export async function setNewPassword(password: string) {
  const { error } = await getSupabase().auth.updateUser({ password });
  if (!error) setAuth({ resetting: false });
  return explain(error);
}

/** Refuses if that would lose changes that haven't reached the account. */
export async function signOut(): Promise<string | null> {
  await syncNow();
  const { owner, queue } = getTaskState();
  if (Object.keys(queue).length > 0) {
    return "Some changes haven't been saved to your account yet. Connect to the internet and try again.";
  }
  await stopReminders();
  // Leaves other devices signed in.
  const { error } = await getSupabase().auth.signOut({ scope: "local" });
  if (error) return explain(error);
  closeAccount();
  if (owner) forgetAccount(owner);
  setAuth({ status: "signed-out", email: null });
  return null;
}
