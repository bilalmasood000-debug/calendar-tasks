"use client";

import { useState, type PointerEvent } from "react";
import { yearProgress } from "@/lib/calendar";

/** The year as a straight line, coloured up to a dot at today. */
export function TimeOverview({ today }: { today: Date }) {
  const { day, total } = yearProgress(today);
  const [hovered, setHovered] = useState<number | null>(null);
  const year = today.getFullYear();
  const shown = hovered ?? day;
  const now = (day / total) * 100;

  function point(event: PointerEvent<HTMLDivElement>) {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const at = Math.ceil(((event.clientX - left) / width) * total);
    setHovered(Math.min(total, Math.max(1, at)));
  }

  return (
    <section className="overview" aria-label="Time passed">
      <h2>
        {hovered === null
          ? year
          : new Date(year, 0, hovered).toLocaleDateString("en-GB", {
              weekday: "short",
              day: "numeric",
              month: "long",
            })}
      </h2>
      <p>
        <b>
          Day {shown} of {total}
        </b>
        <span>
          {hovered === null
            ? `${day - 1} passed, ${total - day} left`
            : distance(hovered - day)}
        </span>
      </p>
      <p className="percent">
        {/* Rounded down, so it only says 100% once the year is over. */}
        <b>{Math.floor(((shown - 1) / total) * 100)}%</b>
        <span>{hovered === null ? "of the year passed" : "of the year"}</span>
      </p>
      <div
        className="year"
        aria-hidden="true"
        onPointerDown={point}
        onPointerMove={point}
        onPointerLeave={() => setHovered(null)}
        onPointerCancel={() => setHovered(null)}
      >
        <i className="passed" style={{ width: `${now}%` }} />
        {hovered !== null && hovered !== day && (
          <Dot className="hovered" at={(hovered / total) * 100} />
        )}
        <Dot className="today" at={now} />
      </div>
      <ol className="months" aria-hidden="true">
        {[..."JFMAMJJASOND"].map((letter, month) => (
          <li
            key={month}
            className={month === today.getMonth() ? "current" : ""}
            // As wide as the month is long, so it sits under its own days.
            style={{ flexGrow: new Date(year, month + 1, 0).getDate() }}
          >
            {letter}
          </li>
        ))}
      </ol>
    </section>
  );
}

const Dot = ({ className, at }: { className: string; at: number }) => (
  <i className={className} style={{ left: `${at}%` }} />
);

function distance(days: number): string {
  if (days === 0) return "Today";
  const count = Math.abs(days);
  const unit = count === 1 ? "day" : "days";
  return days < 0 ? `${count} ${unit} ago` : `In ${count} ${unit}`;
}
