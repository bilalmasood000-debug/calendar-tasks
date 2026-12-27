import { monthGrid } from "@/lib/calendar";
import { COUNTRIES, holidaysOn } from "@/lib/holidays";
import { isSkipped, taskOn } from "@/lib/occurrences";
import {
  DAY_NAMES,
  WEEK_ORDER,
  isDone,
  toDateKey,
  type Task,
} from "@/lib/tasks";

type Props = {
  month: Date;
  tasks: Task[];
  todayKey: string;
  onOpenDay: (date: Date) => void;
};

const MAX_SHOWN = 2;
const DAY_END = 1440;

export function MonthView({ month, tasks, todayKey, onOpenDay }: Props) {
  return (
    <div className="month">
      {WEEK_ORDER.map((day) => (
        <span key={day}>{DAY_NAMES[day].slice(0, 3)}</span>
      ))}
      {monthGrid(month).map((date) => {
        const key = toDateKey(date);
        const daily = tasks.filter(
          (t) => t.kind === "daily" && !isSkipped(t, date),
        ).length;
        const due = tasks
          .filter((t) => t.kind !== "daily")
          .map((t) => taskOn(t, date, todayKey))
          .filter((t) => t !== null)
          .sort((a, b) => (a.start ?? DAY_END) - (b.start ?? DAY_END));
        const holidays = holidaysOn(date);
        const more = due.length - MAX_SHOWN;
        const classes = [
          "cell",
          key === todayKey && "today",
          date.getMonth() !== month.getMonth() && "outside",
        ];
        return (
          <button
            key={key}
            className={classes.filter(Boolean).join(" ")}
            aria-label={[
              `${date.toDateString()}: ${due.length + daily} tasks, ${daily} of them daily`,
              ...holidays.map(
                (h) =>
                  `${h.name} in ${h.countries.map((c) => COUNTRIES[c].name).join(", ")}`,
              ),
            ].join(". ")}
            onClick={() => onOpenDay(date)}
          >
            <strong>{date.getDate()}</strong>
            {holidays.map(({ name, countries }) => (
              <em key={name} className="holiday">
                {countries.map((code) => COUNTRIES[code].flag).join("")}
                <span> {name}</span>
              </em>
            ))}
            {due.slice(0, MAX_SHOWN).map((task) => (
              <em
                key={task.id}
                className={`${task.kind} ${isDone(task, date) ? "done" : ""}`}
              >
                {task.title}
              </em>
            ))}
            {more > 0 && <span>+{more} more</span>}
            {daily > 0 && <em className="daily">{daily} daily</em>}
          </button>
        );
      })}
    </div>
  );
}
