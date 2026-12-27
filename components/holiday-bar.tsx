import { COUNTRIES, holidaysOn, type Note } from "@/lib/holidays";
import { toDateKey } from "@/lib/tasks";

const NOTES: Record<Note, { short: string; long: string }> = {
  moon: { short: "Expected", long: "Expected, depends on the moon" },
  thursday: { short: "May move", long: "Day off may move to Thursday" },
};

/** The public holidays on the days shown. Nothing at all when there are none. */
export function HolidayBar({ days }: { days: Date[] }) {
  const isDay = days.length === 1;
  const holidays = days.flatMap((date) =>
    holidaysOn(date).map((holiday) => ({ date, ...holiday })),
  );
  if (holidays.length === 0) return null;
  return (
    <ul className="holiday-bar" aria-label="Public holidays">
      {holidays.map(({ date, name, countries, note }) => (
        <li key={`${toDateKey(date)} ${name}`}>
          {!isDay && (
            <span>
              {date.toLocaleDateString("en-GB", {
                weekday: "short",
                day: "numeric",
              })}
            </span>
          )}
          <b>{name}</b>
          {isDay ? (
            countries.map((code) => (
              <span key={code}>
                <i aria-hidden="true">{COUNTRIES[code].flag}</i>{" "}
                {COUNTRIES[code].name}
              </span>
            ))
          ) : (
            <span
              role="img"
              aria-label={countries.map((c) => COUNTRIES[c].name).join(", ")}
            >
              {countries.map((c) => COUNTRIES[c].flag).join(" ")}
            </span>
          )}
          {note && <small>{NOTES[note][isDay ? "long" : "short"]}</small>}
        </li>
      ))}
    </ul>
  );
}
