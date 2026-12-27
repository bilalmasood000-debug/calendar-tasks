"use client";

import { useCallback, useEffect, useState } from "react";
import { addDays, isScheduled, weekOf } from "@/lib/calendar";
import { startAuth } from "@/lib/auth";
import { minutesNow, useTodayKey } from "@/lib/clock";
import {
  changeOn,
  clearChange,
  periodName,
  setTimesOnce,
  setUsualTimes,
  skipOnce,
  withTimesFor,
} from "@/lib/occurrences";
import { updateTasks, useTasks } from "@/lib/task-store";
import {
  dateOf,
  formatTime,
  fromDateKey,
  toDateKey,
  type ListKind,
  type Task,
} from "@/lib/tasks";
import { Account } from "./account";
import { CalendarGrid } from "./calendar-grid";
import { Clock } from "./clock";
import { GoalDetails } from "./goal-details";
import { Goals } from "./goals";
import { MonthView } from "./month-view";
import { ScopeDialog } from "./scope-dialog";
import { TaskDetails } from "./task-details";
import { TaskList } from "./task-list";
import { TimeOverview } from "./time-overview";
import type { Slot } from "./use-task-drag";

type View = "tasks" | "day" | "week" | "month";
/** The date matters because a task is ticked off per day or per week. */
type Selection = { id: string; dateKey: string; edit?: boolean };
/** A repeating task that was dragged, waiting for "this day or every day?" */
type Move = { task: Task; slot: Slot; from: string };
type Undo = { message: string; run: () => void };

const VIEWS: { id: View; label: string }[] = [
  { id: "tasks", label: "Tasks" },
  { id: "day", label: "Day" },
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
];
const KINDS: ListKind[] = ["once", "daily", "weekly"];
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
  useEffect(() => startAuth(), []);
  const todayKey = useTodayKey();
  if (!saved || !todayKey) return <p className="loading">Loading your tasks</p>;
  const { owner, tasks, saveFailed } = saved;
  // A different account starts fresh, with nothing selected.
  return (
    <Planner
      key={owner}
      saved={tasks}
      saveFailed={saveFailed}
      todayKey={todayKey}
    />
  );
}

type PlannerProps = { saved: Task[]; saveFailed: boolean; todayKey: string };

function Planner({ saved, saveFailed, todayKey }: PlannerProps) {
  const goals = saved.filter((t) => t.kind === "goal");
  const tasks = saved.filter((t) => t.kind !== "goal");
  const today = fromDateKey(todayKey);
  const [view, setView] = useState<View>("tasks");
  const [date, setDate] = useState(today);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [scrollTo, setScrollTo] = useState({
    minutes: MORNING,
    dateKey: todayKey,
  });
  const [pendingMove, setPendingMove] = useState<Move | null>(null);
  const [undo, setUndo] = useState<Undo | null>(null);
  const closeDetails = useCallback(() => setSelection(null), []);

  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), 8000);
    return () => clearTimeout(timer);
  }, [undo]);

  const selected = saved.find((t) => t.id === selection?.id);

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

  /** A weekly task opens the week, the others open their day. */
  function openOnCalendar(task: Task) {
    const now = withTimesFor(task, today) ?? task;
    const inWeek = weekOf(today).find((d) => d.getDay() === now.day);
    const target =
      task.kind === "once"
        ? fromDateKey(dateOf(task, todayKey) ?? todayKey)
        : task.kind === "weekly" && inWeek
          ? inWeek
          : today;
    setSelection({ id: task.id, dateKey: toDateKey(target) });
    show(
      task.kind === "weekly" ? "week" : "day",
      target,
      isScheduled(now) ? now.start : MORNING,
    );
  }

  /** Changes one task, and offers to put back what it replaced. */
  function changeTask(
    id: string,
    message: string,
    change: (task: Task) => Task,
  ) {
    const before = tasks.find((t) => t.id === id);
    if (!before) return;
    const apply = (next: (task: Task) => Task) =>
      updateTasks((all) => all.map((t) => (t.id === id ? next(t) : t)));
    apply(change);
    // Only the schedule goes back, so later edits to the text are kept.
    const { day, date, start, end, changes } = before;
    setUndo({
      message,
      run: () => apply((t) => ({ ...t, day, date, start, end, changes })),
    });
  }

  function schedule(moved: Task, slot: Slot, from: string) {
    const task = tasks.find((t) => t.id === moved.id);
    if (!task) return;
    if (task.kind === "once" || !isScheduled(task)) {
      applyMove({ task, slot, from }, "usual");
    } else if (changeOn(task, fromDateKey(from))) {
      applyMove({ task, slot, from }, "once");
    } else setPendingMove({ task, slot, from });
  }

  function applyMove({ task, slot, from }: Move, scope: "once" | "usual") {
    const { dateKey, start, end } = slot;
    const day = task.kind === "weekly" ? fromDateKey(dateKey).getDay() : null;
    const day0 = fromDateKey(from);
    const times = `${formatTime(start)} to ${formatTime(end)}`;
    changeTask(
      task.id,
      scope === "once"
        ? `${task.title}: ${times}, only ${periodName(task, day0)}`
        : `${task.title}: ${times}`,
      (t) =>
        scope === "once"
          ? setTimesOnce(t, day0, { day, start, end })
          : {
              ...setUsualTimes(t, { day, start, end }),
              date: t.kind === "once" ? dateKey : null,
            },
    );
    setPendingMove(null);
    // On a phone the details would cover the task that was just placed.
    const isPhone = window.matchMedia("(max-width: 680px)").matches;
    setSelection(isPhone ? null : { id: task.id, dateKey });
  }

  function skip(task: Task, dateKey: string) {
    const day = fromDateKey(dateKey);
    changeTask(
      task.id,
      `Skipped ${task.title} for ${periodName(task, day)}`,
      (t) => skipOnce(t, day),
    );
    setSelection(null);
  }

  function restore(task: Task, dateKey: string) {
    changeTask(task.id, `${task.title} is back`, (t) =>
      clearChange(t, fromDateKey(dateKey)),
    );
  }

  function remove(task: Task) {
    const index = saved.indexOf(task);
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
        <h1>
          {titleFor(view, date, today)}
          {view === "tasks" && (
            <>
              {" "}
              <Clock />
            </>
          )}
        </h1>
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
        <Account taskCount={tasks.length} />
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
            <Goals
              goals={goals}
              tasks={tasks}
              today={today}
              selectedId={selection?.id ?? null}
              onOpen={(goal) =>
                setSelection({ id: goal.id, dateKey: todayKey })
              }
            />
            <TimeOverview today={today} />
            <div className="columns">
              {KINDS.map((kind) => (
                <TaskList
                  key={kind}
                  kind={kind}
                  goals={goals}
                  tasks={tasks}
                  today={today}
                  selectedId={selection?.id ?? null}
                  onOpen={openOnCalendar}
                  onRead={(task) =>
                    setSelection({ id: task.id, dateKey: todayKey })
                  }
                  onEdit={(task) =>
                    setSelection({ id: task.id, dateKey: todayKey, edit: true })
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
            onRestore={restore}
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
        {selected?.kind === "goal" && (
          <GoalDetails
            key={selected.id}
            goal={selected}
            tasks={tasks.filter((t) => t.goal === selected.id)}
            today={today}
            onOpenTask={openOnCalendar}
            onClose={closeDetails}
            onDelete={() => remove(selected)}
          />
        )}
        {selected && selected.kind !== "goal" && selection && (
          <TaskDetails
            key={`${selected.id} ${selection.dateKey} ${selection.edit}`}
            task={selected}
            goals={goals}
            date={fromDateKey(selection.dateKey)}
            todayKey={todayKey}
            onCalendar={view !== "tasks"}
            startEditing={selection.edit ?? false}
            onShowOnCalendar={() => openOnCalendar(selected)}
            onDateChange={(dateKey) => setDate(fromDateKey(dateKey))}
            onSkip={() => skip(selected, selection.dateKey)}
            onClose={closeDetails}
            onDelete={() => remove(selected)}
          />
        )}
      </main>
      {pendingMove && (
        <ScopeDialog
          task={pendingMove.task}
          date={fromDateKey(pendingMove.from)}
          onChoose={(scope) => applyMove(pendingMove, scope)}
          onCancel={() => setPendingMove(null)}
        />
      )}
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
