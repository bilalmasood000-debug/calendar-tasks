"use client";

import { useCallback, useEffect, useState } from "react";
import { addDays, isScheduled, weekOf } from "@/lib/calendar";
import { minutesNow, useTodayKey } from "@/lib/clock";
import { updateTasks, useTasks } from "@/lib/task-store";
import { formatTime, fromDateKey, toDateKey, type Task } from "@/lib/tasks";
import { CalendarGrid } from "./calendar-grid";
import { MonthView } from "./month-view";
import { TaskDetails } from "./task-details";
import { TaskList } from "./task-list";
import { TimeOverview } from "./time-overview";
import type { Slot } from "./use-task-drag";

type View = "tasks" | "day" | "week" | "month";
/** The date matters because a task is ticked off per day or per week. */
type Selection = { id: string; dateKey: string };
type Undo = { message: string; run: () => void };

const VIEWS: { id: View; label: string }[] = [
  { id: "tasks", label: "Tasks" },
  { id: "day", label: "Day" },
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
];
const MORNING = 8 * 60;

function titleFor(view: View, date: Date, today: Date): string {
  const format = (d: Date, options: Intl.DateTimeFormatOptions) =>
    d.toLocaleDateString("en-GB", options);
  if (view === "tasks") {
    return format(today, { weekday: "long", day: "numeric", month: "long" });
  }
  if (view === "day") {
    return format(date, { day: "numeric", month: "long", year: "numeric" });
  }
  if (view === "month") return format(date, { month: "long", year: "numeric" });
  const week = weekOf(date);
  return `${format(week[0], { day: "numeric", month: "short" })} to ${format(week[6], { day: "numeric", month: "short", year: "numeric" })}`;
}

export function TaskApp() {
  const saved = useTasks();
  const todayKey = useTodayKey();
  if (!saved || !todayKey) return <p className="loading">Loading your tasks</p>;
  return <Planner {...saved} todayKey={todayKey} />;
}

type PlannerProps = { tasks: Task[]; saveFailed: boolean; todayKey: string };

function Planner({ tasks, saveFailed, todayKey }: PlannerProps) {
  const today = fromDateKey(todayKey);
  const [view, setView] = useState<View>("tasks");
  const [date, setDate] = useState(today);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [scrollTo, setScrollTo] = useState({
    minutes: MORNING,
    dateKey: todayKey,
  });
  const [undo, setUndo] = useState<Undo | null>(null);
  const closeDetails = useCallback(() => setSelection(null), []);

  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), 8000);
    return () => clearTimeout(timer);
  }, [undo]);

  const selected = tasks.find((t) => t.id === selection?.id);

  function show(nextView: View, nextDate: Date, minutes = MORNING) {
    setView(nextView);
    setDate(nextDate);
    setScrollTo({ minutes, dateKey: toDateKey(nextDate) });
  }

  function switchView(nextView: View) {
    setSelection(null);
    // From the task lists, the calendar opens on today.
    show(nextView, view === "tasks" ? today : date);
  }

  function step(direction: 1 | -1) {
    if (view === "month") {
      setDate(new Date(date.getFullYear(), date.getMonth() + direction, 1));
      return;
    }
    const days = direction * (view === "week" ? 7 : 1);
    setDate(addDays(date, days));
    setSelection(
      (s) =>
        s && {
          ...s,
          dateKey: toDateKey(addDays(fromDateKey(s.dateKey), days)),
        },
    );
  }

  function openDay(nextDate: Date) {
    setSelection(null);
    show("day", nextDate);
  }

  /** A daily task opens the day, a weekly task opens the week. */
  function openOnCalendar(task: Task) {
    const inWeek = weekOf(today).find((d) => d.getDay() === task.day);
    const target = task.kind === "weekly" && inWeek ? inWeek : today;
    setSelection({ id: task.id, dateKey: toDateKey(target) });
    show(
      task.kind === "daily" ? "day" : "week",
      target,
      isScheduled(task) ? task.start : MORNING,
    );
  }

  function schedule(task: Task, { dateKey, start, end }: Slot) {
    const day = task.kind === "weekly" ? fromDateKey(dateKey).getDay() : null;
    const setTimes = (times: Pick<Task, "day" | "start" | "end">) =>
      updateTasks((all) =>
        all.map((t) => (t.id === task.id ? { ...t, ...times } : t)),
      );
    setTimes({ day, start, end });
    // On a phone the details would cover the task that was just placed.
    const isPhone = window.matchMedia("(max-width: 680px)").matches;
    setSelection(isPhone ? null : { id: task.id, dateKey });
    setUndo({
      message: `${task.title}: ${formatTime(start)} to ${formatTime(end)}`,
      run: () => setTimes({ day: task.day, start: task.start, end: task.end }),
    });
  }

  function remove(task: Task) {
    const index = tasks.indexOf(task);
    updateTasks((all) => all.filter((t) => t.id !== task.id));
    setSelection(null);
    setUndo({
      message: `Deleted ${task.title}`,
      run: () => updateTasks((all) => all.toSpliced(index, 0, task)),
    });
  }

  return (
    <>
      <header>
        <h1>{titleFor(view, date, today)}</h1>
        {view !== "tasks" && (
          <div className="step">
            <button aria-label="Previous" onClick={() => step(-1)}>
              ‹
            </button>
            <button
              onClick={() => {
                setSelection(null);
                show(view, today, minutesNow());
              }}
            >
              Today
            </button>
            <button aria-label="Next" onClick={() => step(1)}>
              ›
            </button>
          </div>
        )}
        <nav aria-label="Views">
          {VIEWS.map(({ id, label }) => (
            <button
              key={id}
              aria-current={view === id ? "page" : undefined}
              onClick={() => switchView(id)}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>
      {saveFailed && (
        <p className="warning" role="alert">
          This browser isn&apos;t letting the app save, so changes will be lost
          when you close the page.
        </p>
      )}
      <main>
        {view === "tasks" && (
          <div className="lists">
            <TimeOverview today={today} />
            <div className="columns">
              {" "}
              {(["daily", "weekly"] as const).map((kind) => (
                <TaskList
                  key={kind}
                  kind={kind}
                  tasks={tasks}
                  today={today}
                  selectedId={selection?.id ?? null}
                  onOpen={openOnCalendar}
                  onEdit={(task) =>
                    setSelection({ id: task.id, dateKey: todayKey })
                  }
                />
              ))}
            </div>
          </div>
        )}
        {(view === "day" || view === "week") && (
          <CalendarGrid
            key={view}
            days={view === "day" ? [date] : weekOf(date)}
            tasks={tasks}
            todayKey={todayKey}
            selected={selected}
            scrollTo={scrollTo}
            onPick={(task, dateKey) => setSelection({ id: task.id, dateKey })}
            onSchedule={schedule}
            onOpenDay={openDay}
          />
        )}
        {view === "month" && (
          <MonthView
            month={date}
            tasks={tasks}
            todayKey={todayKey}
            onOpenDay={openDay}
          />
        )}
        {selected && selection && (
          <TaskDetails
            key={selected.id}
            task={selected}
            date={fromDateKey(selection.dateKey)}
            focusDescription={view === "tasks"}
            onClose={closeDetails}
            onDelete={() => remove(selected)}
          />
        )}
      </main>
      <div role="status">
        {undo && (
          <div className="toast">
            <span>{undo.message}</span>
            <button
              onClick={() => {
                undo.run();
                setUndo(null);
              }}
            >
              Undo
            </button>
          </div>
        )}
      </div>
    </>
  );
}
