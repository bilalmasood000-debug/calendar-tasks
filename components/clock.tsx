import { useMinutesNow } from "@/lib/clock";
import { toTimeInput } from "@/lib/tasks";

/** The current time. On its own so that only this redraws each minute. */
export function Clock() {
  const minutes = useMinutesNow();
  const hour = Math.floor(minutes / 60);
  const rest = String(minutes % 60).padStart(2, "0");
  return (
    <time dateTime={toTimeInput(minutes)}>
      {hour % 12 || 12}:{rest} {hour < 12 ? "AM" : "PM"}
    </time>
  );
}
