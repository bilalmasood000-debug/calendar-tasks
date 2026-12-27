import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type SubmitEvent,
} from "react";
import {
  sendReset,
  setNewPassword,
  signIn,
  signOut,
  signUp,
  useAuth,
} from "@/lib/auth";
import { useReminderPlace } from "@/lib/push";
import { useSyncStatus, type SyncStatus } from "@/lib/sync-engine";
import { Reminders } from "./reminders";

const STATUS: Record<SyncStatus["state"], { label: string; detail: string }> = {
  idle: { label: "Account", detail: "" },
  saving: { label: "Saving", detail: "Saving your changes." },
  saved: { label: "Saved", detail: "Everything is saved to your account." },
  offline: {
    label: "Offline",
    detail:
      "Can't reach your account. Changes are kept on this device and sent when you're back online.",
  },
  problem: {
    label: "Not saved",
    detail: "Some changes couldn't be saved to your account:",
  },
};

/** The button at the top of the page, and the dialog it opens. */
export function Account({ taskCount }: { taskCount: number }) {
  const auth = useAuth();
  const sync = useSyncStatus();
  const [open, setOpen] = useState(false);
  useReminderPlace(auth.status === "signed-in");
  if (auth.status === "off" || auth.status === "loading") return null;

  const signedIn = auth.status === "signed-in";
  return (
    <>
      <button
        className={`account ${signedIn ? sync.state : ""}`}
        onClick={() => setOpen(true)}
      >
        {signedIn ? STATUS[sync.state].label : "Sign in"}
      </button>
      {auth.resetting ? (
        <Modal title="Choose a new password" onClose={() => {}}>
          <NewPassword />
        </Modal>
      ) : (
        open && (
          <Modal
            title={signedIn ? "Your account" : "Keep your tasks in sync"}
            onClose={() => setOpen(false)}
          >
            {signedIn ? (
              <SignedIn
                email={auth.email}
                sync={sync}
                onDone={() => setOpen(false)}
              />
            ) : (
              <SignInForm taskCount={taskCount} onDone={() => setOpen(false)} />
            )}
          </Modal>
        )
      )}
    </>
  );
}

type ModalProps = {
  title: string;
  onClose: () => void;
  children: ReactNode;
};

function Modal({ title, onClose, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog ref={ref} aria-labelledby="account-title" onClose={onClose}>
      <h2 id="account-title">{title}</h2>
      {children}
    </dialog>
  );
}

type SignedInProps = {
  email: string | null;
  sync: SyncStatus;
  onDone: () => void;
};

function SignedIn({ email, sync, onDone }: SignedInProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      {email && <p>Signed in as {email}</p>}
      <p>
        {STATUS[sync.state].detail} {sync.state === "problem" && sync.message}
      </p>
      <Reminders />
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="wide primary" onClick={onDone}>
        Close
      </button>
      <button
        className="wide"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          const problem = await signOut();
          setBusy(false);
          setError(problem);
          if (!problem) onDone();
        }}
      >
        Sign out
      </button>
    </>
  );
}

type Mode = "sign-in" | "sign-up" | "reset";
const SUBMIT: Record<Mode, string> = {
  "sign-in": "Sign in",
  "sign-up": "Create account",
  reset: "Email me a reset link",
};

type SignInFormProps = { taskCount: number; onDone: () => void };

function SignInForm({ taskCount, onDone }: SignInFormProps) {
  const [mode, setMode] = useState<Mode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function change(next: Mode) {
    setMode(next);
    setError(null);
    setNotice(null);
  }

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    if (mode === "sign-in") {
      const problem = await signIn(email, password);
      if (problem) setError(problem);
      else onDone();
    } else if (mode === "sign-up") {
      const { error: problem, needsConfirmation } = await signUp(
        email,
        password,
      );
      if (problem) setError(problem);
      else if (needsConfirmation) {
        change("sign-in");
        setNotice(
          "Check your email and open the link to finish, then sign in here. If you already have an account, just sign in.",
        );
      } else onDone();
    } else {
      const problem = await sendReset(email);
      if (problem) setError(problem);
      else
        setNotice(
          "If that address has an account, a reset link is on its way.",
        );
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit}>
      <p>
        Sign in to Dayline to see the same tasks on your phone and computer.
        {taskCount > 0 &&
          ` The ${taskCount === 1 ? "task" : `${taskCount} tasks`} on this device will be added to your account.`}
      </p>
      <label>
        Email
        <input
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      {mode !== "reset" && (
        <label>
          Password
          <input
            type="password"
            autoComplete={
              mode === "sign-up" ? "new-password" : "current-password"
            }
            minLength={mode === "sign-up" ? 8 : undefined}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {mode === "sign-up" && <small>At least 8 characters</small>}
        </label>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      <button className="wide primary" disabled={busy}>
        {busy ? "One moment" : SUBMIT[mode]}
      </button>
      <div className="links">
        {mode !== "sign-in" && (
          <button type="button" onClick={() => change("sign-in")}>
            Sign in
          </button>
        )}
        {mode !== "sign-up" && (
          <button type="button" onClick={() => change("sign-up")}>
            Create account
          </button>
        )}
        {mode !== "reset" && (
          <button type="button" onClick={() => change("reset")}>
            Forgot password
          </button>
        )}
        <button type="button" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function NewPassword() {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        setError(await setNewPassword(password));
        setBusy(false);
      }}
    >
      <label>
        New password
        <input
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <small>At least 8 characters</small>
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="wide primary" disabled={busy}>
        Save password
      </button>
    </form>
  );
}
