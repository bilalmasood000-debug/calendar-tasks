import { useMemo } from "react";
import { withTimesFor } from "@/lib/occurrences";
import { parseNotes, siteOf, splitLinks } from "@/lib/notes";
import {
  DAY_NAMES,
  dateOf,
  formatTime,
  fromDateKey,
  type Task,
} from "@/lib/tasks";

type Props = {
  task: Task;
  goal: Task | undefined;
  date: Date;
  todayKey: string;
};

/** The task as something to read. Editing is a separate step. */
export function TaskReader({ task, goal, date, todayKey }: Props) {
  const { parts, request } = useMemo(
    () => parseNotes(task.description),
    [task.description],
  );
  return (
    <>
      <h2>{task.title}</h2>
      <p className="when">
        {whenText(task, date, todayKey)}
        {goal && <span className="for-goal">{goal.title}</span>}
      </p>
      <div className="notes">
        {parts.map((part, i) => {
          if (part.type === "heading") return <h3 key={i}>{part.text}</h3>;
          if (part.type === "text") {
            return (
              <p key={i}>
                <Linked text={part.text} />
              </p>
            );
          }
          return (
            <section key={i} className="pick">
              <small>
                {part.label}
                {part.url && <span>{siteOf(part.url)}</span>}
              </small>
              {part.url ? (
                <a href={part.url} target="_blank" rel="noopener noreferrer">
                  {part.title}
                </a>
              ) : (
                <b>{part.title}</b>
              )}
              {part.text && (
                <p>
                  <Linked text={part.text} />
                </p>
              )}
              {part.detail && <span className="detail">{part.detail}</span>}
            </section>
          );
        })}
        {parts.length === 0 && !request && (
          <p className="none">No description yet.</p>
        )}
        {request && (
          <p className="request">
            <b>You asked Claude for</b>
            {request}
          </p>
        )}
      </div>
    </>
  );
}

function Linked({ text }: { text: string }) {
  return splitLinks(text).map((piece, i) =>
    typeof piece === "string" ? (
      piece
    ) : (
      <a key={i} href={piece.url} target="_blank" rel="noopener noreferrer">
        {piece.label}
      </a>
    ),
  );
}

export function whenText(task: Task, date: Date, todayKey: string): string {
  const now = withTimesFor(task, date);
  let day = "Every day";
  if (task.kind === "weekly") {
    day =
      now && now.day !== null ? `Every ${DAY_NAMES[now.day]}` : "Every week";
  }
  if (task.kind === "once") {
    day = fromDateKey(dateOf(task, todayKey) ?? todayKey).toLocaleDateString(
      "en-GB",
      { weekday: "long", day: "numeric", month: "long" },
    );
  }
  if (!now) return `${day}, skipped this time`;
  if (now.start === null || now.end === null) return `${day}, no time set`;
  return `${day}, ${formatTime(now.start)} to ${formatTime(now.end)}`;
}
