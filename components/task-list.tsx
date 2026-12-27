import { useState, type ClipboardEvent, type SubmitEvent } from "react";
import { previewOf } from "@/lib/notes";
import { changeOn, isSkipped, withTimesFor } from "@/lib/occurrences";
import { updateTasks } from "@/lib/task-store";
import {
  DAY_NAMES,
  LAST_DATE,
  TITLE_MAX,
  canPlanFor,
  createTask,
  dateOf,
  formatTime,
  fromDateKey,
  groupTasks,
  isDone,
  titlesFromText,
  toDateKey,
  toggleDone,
  type Kind,
  type Task,
} from "@/lib/tasks";
import { addDays } from "@/lib/calendar";
import { ProgressRing } from "./progress-ring";

const TEXT: Record<Kind, { heading: string; period: string; empty: string }> = {
  once: {
    heading: "One time",
    period: "today",
    empty: "Add the things you need to do once, like a call or a report.",
  },
  daily: {
    heading: "Every day",
    period: "today",
    empty: "Add the things you do every day, one per line.",
  },
  weekly: {
    heading: "Every week",
    period: "this week",
    empty: "Add the things you do once a week, one per line.",
  },
};

type Props = {
  kind: Kind;
  tasks: Task[];
  today: Date;
  selectedId: string | null;
  /** Shows the task on the calendar. */
  onOpen: (task: Task) => void;
  onRead: (task: Task) => void;
  onEdit: (task: Task) => void;
};

export function TaskList({
  kind,
  tasks,
  today,
  selectedId,
  onOpen,
  onRead,
  onEdit,
}: Props) {
  const [draft, setDraft] = useState("");
  const [plannedFor, setPlannedFor] = useState<string | null>(null);
  const todayKey = toDateKey(today);
  const { heading, period, empty } = TEXT[kind];
  const mine = tasks.filter((t) => t.kind === kind);
  const due = mine.filter((t) =>
    kind === "once"
      ? t.done[0] === todayKey ||
        (!t.done[0] && dateOf(t, todayKey) === todayKey)
      : !isSkipped(t, today),
  );
  const doneCount = due.filter((t) => isDone(t, today)).length;

  function add(text: string) {
    const planned =
      plannedFor && canPlanFor(plannedFor, todayKey) ? plannedFor : todayKey;
    const now = Date.now();
    const added = titlesFromText(text).map((title, i) => {
      // A millisecond apart, so a pasted list keeps its order.
      const createdAt = new Date(now + i).toISOString();
      const id = crypto.randomUUID();
      const date = kind === "once" ? planned : null;
      return createTask(kind, title, id, createdAt, date);
    });
    if (added.length) updateTasks((all) => [...all, ...added]);
    setDraft("");
    setPlannedFor(null);
  }

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    add(draft);
  }

  // A pasted list becomes one task per line.
  function onPaste(event: ClipboardEvent<HTMLInputElement>) {
    const text = event.clipboardData.getData("text");
    if (titlesFromText(text).length < 2) return;
    event.preventDefault();
    add(text);
  }

  return (
    <section className={`list ${kind}`} aria-labelledby={`${kind}-heading`}>
      <div className="top">
        <div>
          <h2 id={`${kind}-heading`}>{heading}</h2>
          <p>
            {due.length > 0 || (mine.length > 0 && kind !== "once")
              ? `${doneCount} of ${due.length} done ${period}`
              : mine.length > 0
                ? "Nothing due today"
                : "No tasks yet"}
          </p>
        </div>
        <ProgressRing value={due.length ? doneCount / due.length : 0} />
      </div>
      <form className="add" onSubmit={onSubmit}>
        <input
          aria-label={`New ${kind} task`}
          placeholder="Type a task, press Enter"
          autoComplete="off"
          maxLength={TITLE_MAX}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onPaste={onPaste}
        />
        <button>Add</button>
        {kind === "once" && (
          <DatePicker
            today={today}
            value={plannedFor ?? todayKey}
            onChange={setPlannedFor}
          />
        )}
      </form>
      {mine.length === 0 && <p className="empty">{empty}</p>}
      {groupTasks(tasks, kind, today).map((group) => (
        <div key={group.label}>
          <h3>{group.label}</h3>
          <ul>
            {group.tasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                today={today}
                selected={task.id === selectedId}
                onToggle={() =>
                  updateTasks((all) =>
                    all.map((t) =>
                      t.id === task.id ? toggleDone(t, today) : t,
                    ),
                  )
                }
                onOpen={() => onOpen(task)}
                onRead={() => onRead(task)}
                onEdit={() => onEdit(task)}
              />
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

type DatePickerProps = {
  today: Date;
  value: string;
  onChange: (dateKey: string) => void;
};

/** The day for the task being typed. Most are for today or tomorrow. */
function DatePicker({ today, value, onChange }: DatePickerProps) {
  const todayKey = toDateKey(today);
  const quick = [
    { label: "Today", key: todayKey },
    { label: "Tomorrow", key: toDateKey(addDays(today, 1)) },
  ];
  return (
    <div className="planned">
      {quick.map(({ label, key }) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onChange(key)}
        >
          {label}
        </button>
      ))}
      <input
        type="date"
        aria-label="Date"
        required
        min={todayKey}
        max={LAST_DATE}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

type RowProps = {
  task: Task;
  today: Date;
  selected: boolean;
  onToggle: () => void;
  onOpen: () => void;
  onRead: () => void;
  onEdit: () => void;
};

/** The time shown under a task, with what's different today or this week. */
function timeText(task: Task, today: Date): string {
  if (task.kind === "once") return onceText(task, toDateKey(today));
  const { period } = TEXT[task.kind];
  const now = withTimesFor(task, today);
  if (!now) return `Skipped ${period}`;
  if (now.start === null || now.end === null) return "Set a time";
  const times = `${formatTime(now.start)} to ${formatTime(now.end)}`;
  if (!changeOn(task, today)) return times;
  const day =
    now.day !== null && now.day !== task.day ? `${DAY_NAMES[now.day]}, ` : "";
  return `${day}${times} ${period}`;
}

/** The group heading already says "Today" or "Tomorrow". */
function onceText(task: Task, todayKey: string): string {
  const { date, done, start, end } = task;
  const short = (key: string) =>
    fromDateKey(key).toLocaleDateString("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
  if (done[0]) return `Finished ${short(done[0])}`;
  const parts: string[] = [];
  const tomorrowKey = toDateKey(addDays(fromDateKey(todayKey), 1));
  if (date && date > tomorrowKey) parts.push(short(date));
  if (start !== null && end !== null) {
    parts.push(`${formatTime(start)} to ${formatTime(end)}`);
  }
  if (date && date < todayKey) parts.push(`moved from ${short(date)}`);
  return parts.join(", ") || "Set a time";
}

function TaskRow({
  task,
  today,
  selected,
  onToggle,
  onOpen,
  onRead,
  onEdit,
}: RowProps) {
  const done = isDone(task, today);
  const preview = previewOf(task.description);
  return (
    <li className={`${done ? "done" : ""} ${selected ? "selected" : ""}`}>
      <button
        className="tick"
        aria-pressed={done}
        aria-label={`Done: ${task.title}`}
        disabled={isSkipped(task, today)}
        onClick={onToggle}
      >
        <i />
      </button>
      <div className="text">
        <button className="open" onClick={onOpen}>
          <b>{task.title}</b>
          <small>{timeText(task, today)}</small>
        </button>
        {preview && (
          <button className="preview" onClick={onRead}>
            <span>{preview}</span>
          </button>
        )}
      </div>
      <button
        className="edit"
        aria-label={`${preview ? "Read" : "Add details to"} ${task.title}`}
        onClick={preview ? onRead : onEdit}
      >
        {preview ? "Read" : "Add details"}
      </button>
    </li>
  );
}
