import { useState } from "react";
import { isScheduled } from "@/lib/calendar";
import {
  changeOn,
  clearChange,
  periodName,
  setTimesOnce,
  setUsualTimes,
  withTimesFor,
  type Times,
} from "@/lib/occurrences";
import { updateTasks } from "@/lib/task-store";
import {
  DAY_NAMES,
  DESCRIPTION_MAX,
  LAST_DATE,
  TITLE_MAX,
  WEEK_ORDER,
  canPlanFor,
  dateOf,
  fromDateKey,
  isDone,
  parseTimes,
  toggleDone,
  toTimeInput,
  type Kind,
  type Task,
} from "@/lib/tasks";
import { TaskReader } from "./task-reader";
import { useEscape } from "./use-escape";

const HEADINGS: Record<Kind, string> = {
  once: "One-time task",
  daily: "Daily task",
  weekly: "Weekly task",
  goal: "Goal",
};

type Props = {
  task: Task;
  goals: Task[];
  /** The day or week that "Mark as done" applies to. */
  date: Date;
  todayKey: string;
  /** On the calendar, where one day can differ from the rest. */
  onCalendar: boolean;
  /** Straight to the form, for a task that has nothing to read yet. */
  startEditing: boolean;
  /** From the lists: go to the day or week it belongs to. */
  onShowOnCalendar: () => void;
  /** A one-time task got another date. */
  onDateChange: (dateKey: string) => void;
  onSkip: () => void;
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
  goals,
  date,
  todayKey,
  onCalendar,
  startEditing,
  onShowOnCalendar,
  onDateChange,
  onSkip,
  onClose,
  onDelete,
}: Props) {
  const [editing, setEditing] = useState(startEditing);
  const [title, setTitle] = useState(task.title);
  const [draft, setDraft] = useState<TimeDraft | null>(null);
  const [dateDraft, setDateDraft] = useState<string | null>(null);
  const repeats = task.kind !== "once";
  const canChangeOnce = onCalendar && repeats && isScheduled(task);
  const change = changeOn(task, date);
  const [scope, setScope] = useState<"usual" | "once" | null>(null);
  const once =
    canChangeOnce && (scope ? scope === "once" : change !== undefined);
  const shown = (once && withTimesFor(task, date)) || task;
  // Dragging the task on the calendar changes its times, so an old draft goes.
  const typed =
    draft && draft.start === shown.start && draft.end === shown.end
      ? draft
      : null;
  const from = typed ? typed.from : toTimeInput(shown.start);
  const to = typed ? typed.to : toTimeInput(shown.end);
  const done = isDone(task, date);
  const times = readTimes(from, to);

  const goal = goals.find((g) => g.id === task.goal);
  useEscape(onClose);

  function save(change: Partial<Task>) {
    updateTasks((all) =>
      all.map((t) => (t.id === task.id ? { ...t, ...change } : t)),
    );
  }

  function readTimes(nextFrom: string, nextTo: string) {
    const next = parseTimes(nextFrom, nextTo);
    return once && next.ok && next.start === null
      ? { ok: false as const, error: "Add a time, or skip it instead." }
      : next;
  }

  function saveTimes(times: Times) {
    const { day, start, end } = times;
    save(
      once && start !== null && end !== null
        ? setTimesOnce(task, date, { day, start, end })
        : setUsualTimes(task, times),
    );
  }

  function changeTimes(nextFrom: string, nextTo: string) {
    const next = readTimes(nextFrom, nextTo);
    if (next.ok) {
      setDraft(null);
      saveTimes({ day: shown.day, start: next.start, end: next.end });
    } else {
      const { start, end } = shown;
      setDraft({ from: nextFrom, to: nextTo, start, end });
    }
  }

  const className = isScheduled(task) ? "" : "unscheduled";
  const markDone = (
    <button
      className="wide"
      onClick={() =>
        save(toggleDone(task, repeats ? date : fromDateKey(todayKey)))
      }
    >
      {done ? "Mark as not done" : "Mark as done"}
      {repeats && ` for ${periodName(task, date)}`}
    </button>
  );
  const skip = onCalendar && repeats && (
    <button className="wide" onClick={onSkip}>
      Skip {periodName(task, date)}
    </button>
  );

  if (!editing) {
    return (
      <aside aria-label="Task" className={`reading ${task.kind} ${className}`}>
        <div className="bar">
          <button onClick={() => setEditing(true)}>Edit</button>
          <button onClick={onClose}>Close</button>
        </div>
        <TaskReader task={task} goal={goal} date={date} todayKey={todayKey} />
        {markDone}
        {!onCalendar && (
          <button className="wide" onClick={onShowOnCalendar}>
            Show in {task.kind === "weekly" ? "Week" : "Day"}
          </button>
        )}
        {skip}
      </aside>
    );
  }

  return (
    <aside aria-label="Edit task" className={className}>
      <h2>{HEADINGS[task.kind]}</h2>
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
          autoFocus={!onCalendar}
          maxLength={DESCRIPTION_MAX}
          placeholder="Notes, steps or links"
          value={task.description}
          onChange={(e) => save({ description: e.target.value })}
        />
      </label>
      {goals.length > 0 && (
        <label>
          Goal
          <select
            value={goal?.id ?? ""}
            onChange={(e) => save({ goal: e.target.value || null })}
          >
            <option value="">No goal</option>
            {goals.map(({ id, title }) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </select>
        </label>
      )}
      {canChangeOnce && (
        <fieldset className="scope">
          <legend>Change the time for</legend>
          {(["usual", "once"] as const).map((value) => (
            <label key={value}>
              <input
                type="radio"
                name="scope"
                checked={once === (value === "once")}
                onChange={() => {
                  setScope(value);
                  setDraft(null);
                }}
              />
              {value === "once"
                ? `Only ${periodName(task, date)}`
                : task.kind === "daily"
                  ? "Every day"
                  : "Every week"}
            </label>
          ))}
        </fieldset>
      )}
      {task.kind === "weekly" && (
        <label>
          Day
          <select
            value={shown.day ?? ""}
            onChange={(e) =>
              saveTimes({
                day: e.target.value === "" ? null : Number(e.target.value),
                start: shown.start,
                end: shown.end,
              })
            }
          >
            {!once && <option value="">No day yet</option>}
            {WEEK_ORDER.map((day) => (
              <option key={day} value={day}>
                {DAY_NAMES[day]}
              </option>
            ))}
          </select>
        </label>
      )}
      {task.kind === "once" && (
        <label>
          Date
          <input
            type="date"
            min={todayKey}
            max={LAST_DATE}
            value={dateDraft ?? dateOf(task, todayKey) ?? ""}
            onChange={(e) => {
              const next = e.target.value;
              setDateDraft(next);
              if (!canPlanFor(next, todayKey)) return;
              save({ date: next });
              onDateChange(next);
            }}
            onBlur={() => setDateDraft(null)}
          />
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
      <button
        className="wide primary"
        onClick={() => (startEditing ? onClose() : setEditing(false))}
      >
        Done
      </button>
      {markDone}
      {skip}
      {once && change && (
        <button
          className="wide"
          onClick={() => {
            setScope(null);
            save(clearChange(task, date));
          }}
        >
          Go back to the usual time
        </button>
      )}
      {!once && task.start !== null && (
        <button
          className="wide"
          onClick={() => saveTimes({ day: task.day, start: null, end: null })}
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
