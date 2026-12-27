import { useState, type ClipboardEvent, type SubmitEvent } from "react";
import {
  MAX_GOALS,
  createGoal,
  goalProgress,
  goalsByYear,
  planningYear,
  toPercent,
  weekProgress,
} from "@/lib/goals";
import { updateTasks } from "@/lib/task-store";
import { TITLE_MAX, isDone, titlesFromText, type Task } from "@/lib/tasks";

type Props = {
  goals: Task[];
  tasks: Task[];
  today: Date;
  selectedId: string | null;
  onOpen: (goal: Task) => void;
};

/** The year's few goals, above everything else. */
export function Goals({ goals, tasks, today, selectedId, onOpen }: Props) {
  return goalsByYear(goals, today).map((group) => (
    <section key={group.year} className="goals">
      <div className="head">
        <h2>{group.year} goals</h2>
        {group.goals.length > 0 && (
          <p>
            <b>{toPercent(overall(group.goals, tasks))}</b> achieved overall
          </p>
        )}
      </div>
      <ul>
        {group.goals.map((goal) => (
          <li key={goal.id}>
            <GoalCard
              goal={goal}
              tasks={tasksFor(goal, tasks)}
              today={today}
              selected={goal.id === selectedId}
              onOpen={() => onOpen(goal)}
            />
          </li>
        ))}
        {group.year === planningYear(today) &&
          group.goals.length < MAX_GOALS && (
            <li>
              <AddGoal
                year={group.year}
                room={MAX_GOALS - group.goals.length}
              />
            </li>
          )}
      </ul>
    </section>
  ));
}

const tasksFor = (goal: Task, tasks: Task[]) =>
  tasks.filter((t) => t.goal === goal.id);

/** Every goal counts the same. */
function overall(goals: Task[], tasks: Task[]): number {
  const shares = goals.map((g) => goalProgress(g, tasksFor(g, tasks)).share);
  return shares.reduce((sum, share) => sum + share, 0) / goals.length;
}

type GoalCardProps = {
  goal: Task;
  tasks: Task[];
  today: Date;
  selected: boolean;
  onOpen: () => void;
};

function GoalCard({ goal, tasks, today, selected, onOpen }: GoalCardProps) {
  const achieved = isDone(goal, today);
  const { share, text } = goalProgress(goal, tasks);
  const { done, total } = weekProgress(tasks, today);
  let week = total ? `${done} of ${total} this week` : "Nothing this week";
  if (tasks.length === 0) week = "Plan the first task";
  if (achieved) week = "";
  return (
    <button aria-pressed={selected} onClick={onOpen}>
      <b>{goal.title}</b>
      <span className="year-progress">
        <strong>{toPercent(share)}</strong> {text}
      </span>
      <span className="meter">
        <i style={{ width: `${share * 100}%` }} />
      </span>
      {week && <small>{week}</small>}
    </button>
  );
}

function AddGoal({ year, room }: { year: number; room: number }) {
  const [draft, setDraft] = useState("");

  function add(text: string) {
    const now = Date.now();
    const added = titlesFromText(text)
      .slice(0, room)
      .map((title, i) =>
        createGoal(
          title,
          year,
          crypto.randomUUID(),
          new Date(now + i).toISOString(),
        ),
      );
    if (added.length) updateTasks((all) => [...all, ...added]);
    setDraft("");
  }

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    add(draft);
  }

  // A pasted list becomes one goal per line.
  function onPaste(event: ClipboardEvent<HTMLInputElement>) {
    const text = event.clipboardData.getData("text");
    if (titlesFromText(text).length < 2) return;
    event.preventDefault();
    add(text);
  }

  return (
    <form onSubmit={onSubmit}>
      <input
        aria-label={`New goal for ${year}`}
        placeholder="Add a goal"
        autoComplete="off"
        maxLength={TITLE_MAX}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onPaste={onPaste}
      />
      {draft.trim() ? (
        <button>Add</button>
      ) : (
        <small>
          {room === MAX_GOALS
            ? "Like “Read 12 books”"
            : `Room for ${room} more`}
        </small>
      )}
    </form>
  );
}
