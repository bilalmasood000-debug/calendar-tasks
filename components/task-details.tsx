import { useEffect, useState } from "react";
import { updateTasks } from "@/lib/task-store";
import {
  DAY_NAMES,
  DESCRIPTION_MAX,
  TITLE_MAX,
  WEEK_ORDER,
  parseTimes,
  toTimeInput,
  type Task,
} from "@/lib/tasks";

type Props = { task: Task; onClose: () => void; onDelete: () => void };

/** Every valid change saves as it is made, so there is no Save button. */
export function TaskDetails({ task, onClose, onDelete }: Props) {
  // Kept here as typed, because a half-finished title or time isn't valid yet.
  const [title, setTitle] = useState(task.title);
  const [from, setFrom] = useState(toTimeInput(task.start));
  const [to, setTo] = useState(toTimeInput(task.end));
  const times = parseTimes(from, to);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  function save(change: Partial<Task>) {
    updateTasks((all) =>
      all.map((t) => (t.id === task.id ? { ...t, ...change } : t)),
    );
  }

  function changeTimes(nextFrom: string, nextTo: string) {
    setFrom(nextFrom);
    setTo(nextTo);
    const next = parseTimes(nextFrom, nextTo);
    if (next.ok) save({ start: next.start, end: next.end });
  }

  return (
    <aside aria-label="Task details">
      <h2>{task.kind === "daily" ? "Daily task" : "Weekly task"}</h2>
      <label>
        Task
        <input
          value={title}
          maxLength={TITLE_MAX}
          onChange={(e) => {
            setTitle(e.target.value);
            const next = e.target.value.trim();
            if (next) save({ title: next });
          }}
        />
      </label>
      {!title.trim() && (
        <p className="error" role="alert">
          The task needs a name. Until you type one, it stays “{task.title}”.
        </p>
      )}
      <label>
        Description
        <textarea
          rows={5}
          autoFocus
          maxLength={DESCRIPTION_MAX}
          placeholder="Notes, steps or links"
          value={task.description}
          onChange={(e) => save({ description: e.target.value })}
        />
      </label>
      {task.kind === "weekly" && (
        <label>
          Day
          <select
            value={task.day ?? ""}
            onChange={(e) =>
              save({
                day: e.target.value === "" ? null : Number(e.target.value),
              })
            }
          >
            <option value="">No day yet</option>
            {WEEK_ORDER.map((day) => (
              <option key={day} value={day}>
                {DAY_NAMES[day]}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="two">
        <label>
          From
          <input
            type="time"
            value={from}
            onChange={(e) => changeTimes(e.target.value, to)}
          />
        </label>
        <label>
          To
          <input
            type="time"
            value={to}
            onChange={(e) => changeTimes(from, e.target.value)}
          />
        </label>
      </div>
      {!times.ok && (
        <p className="error" role="alert">
          {times.error}
        </p>
      )}
      <button className="wide primary" onClick={onClose}>
        Done
      </button>
      <button className="wide danger" onClick={onDelete}>
        Delete task
      </button>
    </aside>
  );
}
