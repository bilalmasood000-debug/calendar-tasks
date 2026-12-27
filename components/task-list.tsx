import { useState, type ClipboardEvent, type SubmitEvent } from "react";
import { previewOf } from "@/lib/notes";
import { changeOn, isSkipped, withTimesFor } from "@/lib/occurrences";
import { updateTasks } from "@/lib/task-store";
import {
  DAY_NAMES,
  TITLE_MAX,
  createTask,
  formatTime,
  groupTasks,
  isDone,
  titlesFromText,
  toggleDone,
  type Kind,
  type Task,
} from "@/lib/tasks";
import { ProgressRing } from "./progress-ring";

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
  const mine = tasks.filter((t) => t.kind === kind);
  const due = mine.filter((t) => !isSkipped(t, today));
  const doneCount = due.filter((t) => isDone(t, today)).length;

  function add(text: string) {
    const now = Date.now();
    const added = titlesFromText(text).map((title, i) => {
      // A millisecond apart, so a pasted list keeps its order.
      const createdAt = new Date(now + i).toISOString();
      return createTask(kind, title, crypto.randomUUID(), createdAt);
    });
    if (added.length) updateTasks((all) => [...all, ...added]);
    setDraft("");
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
          <h2 id={`${kind}-heading`}>
            {kind === "daily" ? "Every day" : "Every week"}
          </h2>
          <p>
            {mine.length
              ? `${doneCount} of ${due.length} done ${kind === "daily" ? "today" : "this week"}`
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
      </form>
      {mine.length === 0 && (
        <p className="empty">
          {kind === "daily"
            ? "Add the things you do every day, one per line."
            : "Add the things you do once a week, one per line."}
        </p>
      )}
      {groupTasks(tasks, kind).map((group) => (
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
  const period = task.kind === "daily" ? "today" : "this week";
  const now = withTimesFor(task, today);
  if (!now) return `Skipped ${period}`;
  if (now.start === null || now.end === null) return "Set a time";
  const times = `${formatTime(now.start)} to ${formatTime(now.end)}`;
  if (!changeOn(task, today)) return times;
  const day =
    now.day !== null && now.day !== task.day ? `${DAY_NAMES[now.day]}, ` : "";
  return `${day}${times} ${period}`;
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
