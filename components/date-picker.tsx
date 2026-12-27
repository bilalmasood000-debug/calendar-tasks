import { addDays } from "@/lib/calendar";
import { LAST_DATE, toDateKey } from "@/lib/tasks";

type DatePickerProps = {
  today: Date;
  value: string;
  onChange: (dateKey: string) => void;
};

/** The day for the task being typed. Most are for today or tomorrow. */
export function DatePicker({ today, value, onChange }: DatePickerProps) {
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
