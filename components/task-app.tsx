"use client";

import { useEffect, useState } from "react";
import { updateTasks, useTasks, useTodayKey } from "@/lib/task-store";
import { fromDateKey, type Task } from "@/lib/tasks";
import { TaskDetails } from "./task-details";
import { TaskList } from "./task-list";

type Deleted = { task: Task; index: number };

export function TaskApp() {
  const saved = useTasks();
  const todayKey = useTodayKey();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [deleted, setDeleted] = useState<Deleted | null>(null);

  useEffect(() => {
    if (!deleted) return;
    const timer = setTimeout(() => setDeleted(null), 8000);
    return () => clearTimeout(timer);
  }, [deleted]);

  if (!saved || !todayKey) return <p className="loading">Loading your tasks</p>;

  const { tasks, saveFailed } = saved;
  const today = fromDateKey(todayKey);
  const selected = tasks.find((t) => t.id === selectedId);

  function remove(task: Task) {
    setDeleted({ task, index: tasks.indexOf(task) });
    setSelectedId(null);
    updateTasks((all) => all.filter((t) => t.id !== task.id));
  }

  function undoDelete({ task, index }: Deleted) {
    updateTasks((all) => all.toSpliced(index, 0, task));
    setDeleted(null);
  }

  return (
    <>
      <header>
        <h1>
          {today.toLocaleDateString("en-GB", {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </h1>
      </header>
      {saveFailed && (
        <p className="warning" role="alert">
          This browser isn&apos;t letting the app save, so changes will be lost
          when you close the page.
        </p>
      )}
      <main>
        <div className="lists">
          {(["daily", "weekly"] as const).map((kind) => (
            <TaskList
              key={kind}
              kind={kind}
              tasks={tasks}
              today={today}
              selectedId={selectedId}
              onSelect={setSelectedId}
            />
          ))}
        </div>
        {selected && (
          <TaskDetails
            key={selected.id}
            task={selected}
            onClose={() => setSelectedId(null)}
            onDelete={() => remove(selected)}
          />
        )}
      </main>
      <div role="status">
        {deleted && (
          <div className="toast">
            <span>Deleted {deleted.task.title}</span>
            <button onClick={() => undoDelete(deleted)}>Undo</button>
          </div>
        )}
      </div>
    </>
  );
}
