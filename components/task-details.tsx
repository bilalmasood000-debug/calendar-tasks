import { useEffect, useState } from "react";
import { isScheduled } from "@/lib/calendar";
import { updateTasks } from "@/lib/task-store";
import {
  DAY_NAMES,
  DESCRIPTION_MAX,
  TITLE_MAX,
  WEEK_ORDER,
  isDone,
  mondayOf,
  parseTimes,
  toggleDone,
  toTimeInput,
  type Task,
} from "@/lib/tasks";

type Props = {
  task: Task;
  /** The day or week that "Mark as done" applies to. */
  date: Date;
  focusDescription: boolean;
  onClose: () => void;
  onDelete: () => void;
};

/** Times that can't be saved yet, and the saved times they were typed over. */
type TimeDraft = {
  from: string;
  to: string;
  start: number | null;
  end: number | null;
};

/** Every valid change saves as it is made, so there is no Save button. */
export function TaskDetails({
  task,
  date,
  focusDescription,
  onClose,
  onDelete,
}: Props) {
  const [title, setTitle] = useState(task.title);
  const [draft, setDraft] = useState<TimeDraft | null>(null);
  // Dragging the task on the calendar changes its times, so an old draft goes.
  const typed =
    draft && draft.start === task.start && draft.end === task.end
      ? draft
      : null;
  const from = typed ? typed.from : toTimeInput(task.start);
  const to = typed ? typed.to : toTimeInput(task.end);
  const done = isDone(task, date);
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
    const next = parseTimes(nextFrom, nextTo);
    if (next.ok) {
      setDraft(null);
      save({ start: next.start, end: next.end });
    } else {
      setDraft({
        from: nextFrom,
        to: nextTo,
        start: task.start,
        end: task.end,
      });
    }
  }

  return (
    <aside
      aria-label="Task details"
      className={isScheduled(task) ? "" : "unscheduled"}
    >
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
          autoFocus={focusDescription}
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
        Close
      </button>
      <button className="wide" onClick={() => save(toggleDone(task, date))}>
        {done ? "Mark as not done" : "Mark as done"}{" "}
        {task.kind === "daily"
          ? `on ${date.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`
          : `in week of ${mondayOf(date).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`}
      </button>
      {task.start !== null && (
        <button
          className="wide"
          onClick={() => save({ start: null, end: null })}
        >
          Remove the time
        </button>
      )}
      <button className="wide danger" onClick={onDelete}>
        Delete task
      </button>
    </aside>
  );
}
