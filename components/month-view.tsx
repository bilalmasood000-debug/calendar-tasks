import { monthGrid, occursOn } from "@/lib/calendar";
import { DAY_NAMES, WEEK_ORDER, toDateKey, type Task } from "@/lib/tasks";

type Props = {
  month: Date;
  tasks: Task[];
  todayKey: string;
  onOpenDay: (date: Date) => void;
};

const MAX_SHOWN = 2;
const DAY_END = 1440;

export function MonthView({ month, tasks, todayKey, onOpenDay }: Props) {
  const daily = tasks.filter((t) => t.kind === "daily").length;
  const weekly = tasks
    .filter((t) => t.kind === "weekly")
    .sort((a, b) => (a.start ?? DAY_END) - (b.start ?? DAY_END));

  return (
    <div className="month">
      {WEEK_ORDER.map((day) => (
        <span key={day}>{DAY_NAMES[day].slice(0, 3)}</span>
      ))}
      {monthGrid(month).map((date) => {
        const key = toDateKey(date);
        const due = weekly.filter((t) => occursOn(t, date));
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
            aria-label={`${date.toDateString()}: ${due.length} weekly and ${daily} daily tasks`}
            onClick={() => onOpenDay(date)}
          >
            <strong>{date.getDate()}</strong>
            {due.slice(0, MAX_SHOWN).map((task) => (
              <em key={task.id} className="weekly">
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
