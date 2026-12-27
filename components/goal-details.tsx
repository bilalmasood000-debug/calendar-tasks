import { useState, type SubmitEvent } from "react";
import { yearOf } from "@/lib/goals";
import { isSkipped } from "@/lib/occurrences";
import { updateTasks } from "@/lib/task-store";
import {
  DESCRIPTION_MAX,
  TITLE_MAX,
  canPlanFor,
  createTask,
  isDone,
  toDateKey,
  toggleDone,
  type Kind,
  type Task,
} from "@/lib/tasks";
import { DatePicker } from "./date-picker";
import { whenText } from "./task-reader";
import { useEscape } from "./use-escape";

const KINDS: { kind: Kind; label: string }[] = [
  { kind: "daily", label: "Every day" },
  { kind: "weekly", label: "Every week" },
  { kind: "once", label: "One time" },
];

type Props = {
  goal: Task;
  tasks: Task[];
  today: Date;
  onOpenTask: (task: Task) => void;
  onClose: () => void;
  onDelete: () => void;
};

/** One goal, why it matters, and the tasks that get it done. */
export function GoalDetails(props: Props) {
  const { goal, tasks, today, onOpenTask, onClose, onDelete } = props;
  const [title, setTitle] = useState(goal.title);
  const achieved = isDone(goal, today);
  useEscape(onClose);

  function save(id: string, change: (task: Task) => Task) {
    updateTasks((all) => all.map((t) => (t.id === id ? change(t) : t)));
  }

  return (
    <aside aria-label="Goal" className="reading goal">
      <div className="bar">
        <span>Goal for {yearOf(goal)}</span>
        <button onClick={onClose}>Close</button>
      </div>
      <label>
        Goal
        <input
          value={title}
          maxLength={TITLE_MAX}
          onChange={(e) => {
            setTitle(e.target.value);
            const next = e.target.value.trim();
            if (next) save(goal.id, (t) => ({ ...t, title: next }));
          }}
        />
      </label>
      <label>
        Why it matters, and how you&apos;ll know it&apos;s done
        <textarea
          rows={3}
          maxLength={DESCRIPTION_MAX}
          value={goal.description}
          onChange={(e) =>
            save(goal.id, (t) => ({ ...t, description: e.target.value }))
          }
        />
      </label>
      <h3>Tasks for this goal</h3>
      {tasks.length === 0 && (
        <p className="none">
          Start with one small thing you can do every day or every week.
        </p>
      )}
      <div className="list">
        <ul>
          {tasks.map((task) => (
            <li
              key={task.id}
              className={`${task.kind} ${isDone(task, today) ? "done" : ""}`}
            >
              <button
                className="tick"
                aria-pressed={isDone(task, today)}
                aria-label={`Done: ${task.title}`}
                disabled={isSkipped(task, today)}
                onClick={() => save(task.id, (t) => toggleDone(t, today))}
              >
                <i />
              </button>
              <button className="open" onClick={() => onOpenTask(task)}>
                <b>{task.title}</b>
                <small>{whenText(task, today, toDateKey(today))}</small>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <AddTask goal={goal} today={today} />
      <button
        className="wide"
        onClick={() => save(goal.id, (t) => toggleDone(t, today))}
      >
        {achieved ? "Mark as not achieved" : "Mark as achieved"}
      </button>
      <button className="wide danger" onClick={onDelete}>
        Delete goal
      </button>
    </aside>
  );
}

function AddTask({ goal, today }: { goal: Task; today: Date }) {
  const todayKey = toDateKey(today);
  const [draft, setDraft] = useState("");
  const [kind, setKind] = useState<Kind>("daily");
  const [plannedFor, setPlannedFor] = useState(todayKey);

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = draft.trim();
    if (!title) return;
    const planned = canPlanFor(plannedFor, todayKey) ? plannedFor : todayKey;
    const task = createTask(
      kind,
      title,
      crypto.randomUUID(),
      new Date().toISOString(),
      kind === "once" ? planned : null,
    );
    updateTasks((all) => [...all, { ...task, goal: goal.id }]);
    setDraft("");
    setPlannedFor(todayKey);
  }

  return (
    <form className={`add ${kind}`} onSubmit={onSubmit}>
      <input
        aria-label="New task for this goal"
        placeholder="Add a task"
        autoComplete="off"
        maxLength={TITLE_MAX}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
      />
      <button>Add</button>
      <div className="planned">
        {KINDS.map((option) => (
          <button
            key={option.kind}
            type="button"
            aria-pressed={kind === option.kind}
            onClick={() => setKind(option.kind)}
          >
            {option.label}
          </button>
        ))}
      </div>
      {kind === "once" && (
        <DatePicker today={today} value={plannedFor} onChange={setPlannedFor} />
      )}
    </form>
  );
}
