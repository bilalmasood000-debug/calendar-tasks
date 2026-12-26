import { useEffect, useState } from "react";
import { locate, setPlace, usePlace } from "@/lib/place-store";
import { CITIES, prayersOn, type CityId } from "@/lib/prayers";
import { formatTime } from "@/lib/tasks";

/** Chooses the city. Lists the five times when a single day is shown. */
export function PrayerBar({ day }: { day: Date | null }) {
  const { setting, place } = usePlace();
  const [locating, setLocating] = useState(false);
  const [failed, setFailed] = useState(false);
  const isHere = setting.mode === "here";

  // The saved location may be from before a trip, so check it on opening.
  useEffect(() => {
    if (isHere) void locate();
  }, [isHere]);

  async function choose(value: string) {
    setFailed(false);
    if (value === "auto" || value === "off") setPlace({ mode: value });
    else if (value === "here") {
      setLocating(true);
      setFailed(!(await locate()));
      setLocating(false);
    } else setPlace({ mode: "city", city: value as CityId });
  }

  return (
    <div className="prayer-bar">
      <label>
        Prayer times
        <select
          value={setting.mode === "city" ? setting.city : setting.mode}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="auto">
            {setting.mode === "auto" && place
              ? `Automatic: ${place.name}`
              : "Automatic"}
          </option>
          {Object.entries(CITIES).map(([id, city]) => (
            <option key={id} value={id}>
              {city.name}
            </option>
          ))}
          <option value="here">My exact location</option>
          <option value="off">Hide</option>
        </select>
      </label>
      {locating && <span role="status">Finding your location</span>}
      {failed && (
        <span role="alert">
          Your browser didn&apos;t share your location. Choose a city instead.
        </span>
      )}
      {setting.mode === "auto" && !place && (
        <span>Choose your city to see prayer times here.</span>
      )}
      {day && place && (
        <ul>
          {prayersOn(day, place).map((prayer) => (
            <li key={prayer.name}>
              {prayer.name} <b>{formatTime(prayer.minutes)}</b>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
