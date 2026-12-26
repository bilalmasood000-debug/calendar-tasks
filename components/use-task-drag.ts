import {
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type RefObject,
} from "react";
import { DAY_MINUTES, DEFAULT_LENGTH, moveTo, resizeTo } from "@/lib/calendar";
import type { Task } from "@/lib/tasks";

export type Slot = { dateKey: string; start: number; end: number };
export type Preview = Slot & { task: Task };

/** "new" brings an unscheduled task in from the tray. */
export type DragMode = "move" | "resize" | "new";

const START_DISTANCE = 5;
const EDGE = 40;

/**
 * Dragging on the calendar grid. The grid marks each day column with
 * data-date, and this works out the column and time under the pointer.
 */
export function useTaskDrag(
  scroller: RefObject<HTMLDivElement | null>,
  /** `from` is the day the task was dragged from. */
  onDrop: (task: Task, slot: Slot, from: string) => void,
) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const stopRef = useRef<(() => void) | null>(null);
  const justDropped = useRef(false);

  useEffect(() => () => stopRef.current?.(), []);

  function begin(
    event: PointerEvent<HTMLElement>,
    task: Task,
    mode: DragMode,
    dateKey: string | null,
  ) {
    if (event.button !== 0) return;
    stopRef.current?.();

    const { clientX: x0, clientY: y0, pointerId } = event;
    const grabbedAt =
      mode === "move"
        ? y0 - event.currentTarget.getBoundingClientRect().top
        : 0;
    const length =
      task.start !== null && task.end !== null
        ? task.end - task.start
        : DEFAULT_LENGTH;
    // A daily task happens every day anyway, so it stays in its column.
    const canChangeDay =
      mode === "new" || (mode === "move" && task.kind === "weekly");
    let slot: Slot | null = null;
    let moving = false;
    let lastY = y0;

    const slotAt = (x: number, y: number): Slot | null => {
      const box = scroller.current;
      if (!box) return null;
      const area = box.getBoundingClientRect();
      if (
        mode === "new" &&
        (y < area.top || y > area.bottom || x > area.right)
      ) {
        return null;
      }
      const columns = [...box.querySelectorAll<HTMLElement>("[data-date]")];
      const column =
        (canChangeDay &&
          columns.find((c) => {
            const r = c.getBoundingClientRect();
            return x >= r.left && x < r.right;
          })) ||
        columns.find((c) => c.dataset.date === (slot?.dateKey ?? dateKey));
      if (!column) return null;
      const rect = column.getBoundingClientRect();
      const minutes = ((y - grabbedAt - rect.top) / rect.height) * DAY_MINUTES;
      const times =
        mode === "resize" && task.start !== null
          ? resizeTo(task.start, minutes)
          : moveTo(minutes, length);
      return { dateKey: column.dataset.date!, ...times };
    };

    const onMove = (e: globalThis.PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      if (!moving) {
        if (Math.hypot(e.clientX - x0, e.clientY - y0) < START_DISTANCE) return;
        moving = true;
      }
      const box = scroller.current;
      if (box) {
        const area = box.getBoundingClientRect();
        // Only when heading for the edge, so a block grabbed near it stays put.
        const head = box.querySelector(".day-head")?.clientHeight ?? 0;
        const topEdge = area.top + head + EDGE;
        if (e.clientY > lastY && e.clientY > area.bottom - EDGE) {
          box.scrollTop += 12;
        } else if (e.clientY < lastY && e.clientY < topEdge) {
          box.scrollTop -= 12;
        }
        lastY = e.clientY;
      }
      slot = slotAt(e.clientX, e.clientY);
      setPreview(slot && { ...slot, task });
    };

    const stop = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKey, true);
      stopRef.current = null;
      setPreview(null);
    };
    const onUp = (e: globalThis.PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      stop();
      if (!moving) return;
      // The browser sends a click after the drop. It isn't a real click.
      justDropped.current = true;
      setTimeout(() => (justDropped.current = false), 50);
      if (slot) onDrop(task, slot, dateKey ?? slot.dateKey);
    };
    const onCancel = (e: globalThis.PointerEvent) => {
      if (e.pointerId === pointerId) stop();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !moving) return;
      e.stopPropagation();
      stop();
    };

    stopRef.current = stop;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("keydown", onKey, true);
  }

  /** True for the click that follows a drop, which should be ignored. */
  const wasDrop = () => justDropped.current;

  return { preview, begin, wasDrop };
}
