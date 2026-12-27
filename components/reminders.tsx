import { useEffect, useState } from "react";
import { usePlace } from "@/lib/place-store";
import {
  pushSupport,
  readChoice,
  saveChoice,
  type Choice,
  type Support,
} from "@/lib/push";

const HELP: Record<Exclude<Support, "ready">, string> = {
  "add-to-home-screen":
    "To get reminders on this iPhone or iPad, tap Share in Safari, then Add to Home Screen. Open the app from its new icon and sign in there.",
  blocked:
    "Notifications are blocked for this app. Allow them in your device's notification settings, then come back.",
  none: "This browser can't show reminders.",
};

/** Turns reminders on or off for the device being used. */
export function Reminders() {
  const { place } = usePlace();
  const [support, setSupport] = useState(pushSupport);
  const [choice, setChoice] = useState<Choice | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    readChoice().then(setChoice, (e: Error) => setError(e.message));
  }, []);

  async function change(next: Choice) {
    if (!choice) return;
    const wasOff = !choice.tasks && !choice.prayers;
    setChoice(next);
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await saveChoice(next, place);
      if (wasOff) setNotice("A test notification will arrive in a minute.");
    } catch (e) {
      setChoice(choice);
      setError((e as Error).message);
      setSupport(pushSupport());
    }
    setBusy(false);
  }

  return (
    <fieldset className="reminders">
      <legend>Reminders on this device</legend>
      {support !== "ready" ? (
        <p>{HELP[support]}</p>
      ) : (
        <>
          <p>A notification 10 minutes before the start.</p>
          {(["tasks", "prayers"] as const).map((kind) => (
            <label key={kind}>
              {kind === "tasks" ? "Tasks" : "Prayers"}
              <input
                type="checkbox"
                role="switch"
                disabled={!choice || busy}
                checked={choice?.[kind] ?? false}
                onChange={(e) =>
                  choice && change({ ...choice, [kind]: e.target.checked })
                }
              />
            </label>
          ))}
          {choice?.prayers && !place && (
            <p>Choose your city in the Day view to get prayer reminders.</p>
          )}
        </>
      )}
      {notice && <p role="status">{notice}</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}
