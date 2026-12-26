import { useEffect, useRef } from "react";
import { periodName } from "@/lib/occurrences";
import type { Task } from "@/lib/tasks";

type Props = {
  task: Task;
  date: Date;
  onChoose: (scope: "once" | "usual") => void;
  onCancel: () => void;
};

/** Asks whether moving a repeating task is for one day or for good. */
export function ScopeDialog({ task, date, onChoose, onCancel }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);

  return (
    <dialog ref={ref} aria-labelledby="scope-title" onClose={onCancel}>
      <h2 id="scope-title">Move “{task.title}”</h2>
      <p>This task repeats. Which ones should change?</p>
      <button className="wide primary" onClick={() => onChoose("once")}>
        Only {periodName(task, date)}
      </button>
      <button className="wide" onClick={() => onChoose("usual")}>
        {task.kind === "daily" ? "Every day" : "Every week"}
      </button>
      <button className="wide" onClick={onCancel}>
        Cancel
      </button>
    </dialog>
  );
}
