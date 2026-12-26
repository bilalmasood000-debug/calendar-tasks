import { useState, type ClipboardEvent, type SubmitEvent } from "react";
import { updateTasks } from "@/lib/task-store";
import {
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
  onSelect: (id: string) => void;
};

export function TaskList({ kind, tasks, today, selectedId, onSelect }: Props) {
  const [draft, setDraft] = useState("");
  const mine = tasks.filter((t) => t.kind === kind);
  const doneCount = mine.filter((t) => isDone(t, today)).length;

  function add(text: string) {
    const added = titlesFromText(text).map((title) =>
      createTask(kind, title, crypto.randomUUID()),
    );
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
              ? `${doneCount} of ${mine.length} done ${kind === "daily" ? "today" : "this week"}`
              : "No tasks yet"}
          </p>
        </div>
        <ProgressRing value={mine.length ? doneCount / mine.length : 0} />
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
                done={isDone(task, today)}
                selected={task.id === selectedId}
                onToggle={() =>
                  updateTasks((all) =>
                    all.map((t) =>
                      t.id === task.id ? toggleDone(t, today) : t,
                    ),
                  )
                }
                onOpen={() => onSelect(task.id)}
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
  done: boolean;
  selected: boolean;
  onToggle: () => void;
  onOpen: () => void;
};

function TaskRow({ task, done, selected, onToggle, onOpen }: RowProps) {
  return (
    <li className={`${done ? "done" : ""} ${selected ? "selected" : ""}`}>
      <button
        className="tick"
        aria-pressed={done}
        aria-label={`Done: ${task.title}`}
        onClick={onToggle}
      >
        <i />
      </button>
      <button className="open" onClick={onOpen}>
        <b>{task.title}</b>
        {task.description && <span>{task.description}</span>}
        <small>
          {task.start !== null && task.end !== null
            ? `${formatTime(task.start)} to ${formatTime(task.end)}`
            : "Add details"}
        </small>
      </button>
    </li>
  );
}
