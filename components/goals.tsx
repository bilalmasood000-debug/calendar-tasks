import { useState, type ClipboardEvent, type SubmitEvent } from "react";
import {
  MAX_GOALS,
  createGoal,
  goalsByYear,
  planningYear,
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
      <h2>{group.year} goals</h2>
      <ul>
        {group.goals.map((goal) => (
          <li key={goal.id}>
            <GoalCard
              goal={goal}
              tasks={tasks.filter((t) => t.goal === goal.id)}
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

type GoalCardProps = {
  goal: Task;
  tasks: Task[];
  today: Date;
  selected: boolean;
  onOpen: () => void;
};

function GoalCard({ goal, tasks, today, selected, onOpen }: GoalCardProps) {
  const achieved = isDone(goal, today);
  const { done, total } = weekProgress(tasks, today);
  let status = `${done} of ${total} this week`;
  if (total === 0) status = "Nothing this week";
  if (tasks.length === 0) status = "Plan the first task";
  if (achieved) status = "Achieved";
  const share = achieved ? 1 : total ? done / total : 0;
  return (
    <button aria-pressed={selected} onClick={onOpen}>
      <b>{goal.title}</b>
      <span className="meter">
        <i style={{ width: `${share * 100}%` }} />
      </span>
      <small>{status}</small>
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
