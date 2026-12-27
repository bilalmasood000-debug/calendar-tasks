import {
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
} from "react";
import {
  DAY_MINUTES,
  DEFAULT_LENGTH,
  isScheduled,
  layOut,
  moveTo,
  type Placed,
} from "@/lib/calendar";
import { useMinutesNow } from "@/lib/clock";
import { previewOf } from "@/lib/notes";
import { changeOn, isSkipped, taskOn } from "@/lib/occurrences";
import { usePlace } from "@/lib/place-store";
import { prayersOn, type Place } from "@/lib/prayers";
import {
  DAY_NAMES,
  dateOf,
  formatTime,
  isDone,
  toDateKey,
  type Task,
} from "@/lib/tasks";
import { HolidayBar } from "./holiday-bar";
import { PrayerBar } from "./prayer-bar";
import { useTaskDrag, type DragMode, type Slot } from "./use-task-drag";

type Props = {
  days: Date[];
  tasks: Task[];
  todayKey: string;
  selected: Task | undefined;
  /** Time to bring into view. A new object scrolls again. */
  scrollTo: { minutes: number; dateKey: string };
  onPick: (task: Task, dateKey: string) => void;
  /** `from` is the day it was on, which a one-off change applies to. */
  onSchedule: (task: Task, slot: Slot, from: string) => void;
  onRestore: (task: Task, dateKey: string) => void;
  onOpenDay: (date: Date) => void;
};

const HOURS = Array.from({ length: 23 }, (_, i) => i + 1);
const percent = (minutes: number) => `${(minutes / DAY_MINUTES) * 100}%`;

/** The hourly grid, for one day or seven. */
export function CalendarGrid(props: Props) {
  const { days, tasks, todayKey, selected, scrollTo, onPick, onSchedule } =
    props;
  const scroller = useRef<HTMLDivElement>(null);
  const { preview, begin, wasDrop } = useTaskDrag(scroller, onSchedule);
  const { place } = usePlace();
  const isDay = days.length === 1;
  const dayKeys = days.map(toDateKey);
  const trayDateKey = dayKeys.includes(todayKey) ? todayKey : dayKeys[0];
  const placing = selected && !isScheduled(selected) ? selected : null;

  // In the week view, "skipped" means a weekly task's whole week.
  const relevant = tasks.filter((t) => {
    if (t.kind === "once") {
      return !t.done[0] && dayKeys.includes(dateOf(t, todayKey) ?? "");
    }
    return isDay
      ? t.day === null || t.day === days[0].getDay()
      : t.kind === "weekly";
  });
  const skipped = relevant.filter((t) => isSkipped(t, days[0]));
  const tray = tasks.filter(
    (t) =>
      !isScheduled(t) &&
      !skipped.includes(t) &&
      ((!isDay && t.kind !== "once") || relevant.includes(t) || t === selected),
  );

  useLayoutEffect(() => {
    const box = scroller.current;
    const column = box?.querySelector<HTMLElement>(
      `[data-date="${scrollTo.dateKey}"]`,
    );
    if (!box || !column) return;
    box.scrollTop = (scrollTo.minutes / DAY_MINUTES) * column.offsetHeight - 40;
    box.scrollLeft = column.offsetLeft - 80;
  }, [scrollTo]);

  function placeByClick(event: MouseEvent<HTMLElement>, dateKey: string) {
    if (!placing || wasDrop()) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const minutes = ((event.clientY - rect.top) / rect.height) * DAY_MINUTES;
    const length =
      placing.start !== null && placing.end !== null
        ? placing.end - placing.start
        : DEFAULT_LENGTH;
    const times = moveTo(Math.floor(minutes / 30) * 30, length);
    onSchedule(placing, { dateKey, ...times }, dateKey);
  }

  return (
    <div className={`calendar ${placing ? "placing" : ""}`}>
      <PrayerBar day={isDay ? days[0] : null} />
      <HolidayBar days={days} />
      {tray.length > 0 && (
        <div className="tray">
          <span>
            {placing ? (
              <>
                Pick a time for <b>{placing.title}</b>, or drag it:
              </>
            ) : (
              "No time yet:"
            )}
          </span>
          {tray.map((task) => (
            <button
              key={task.id}
              className={`chip ${task.kind} ${task === selected ? "selected" : ""}`}
              aria-pressed={task === selected}
              onPointerDown={(e) => {
                // On touch, a swipe scrolls the tray: tap the chip, then a time.
                if (e.pointerType === "mouse") begin(e, task, "new", null);
              }}
              onClick={() => !wasDrop() && onPick(task, trayDateKey)}
            >
              {task.title}
            </button>
          ))}
        </div>
      )}
      {skipped.length > 0 && (
        <div className="tray">
          <span>
            {isDay
              ? "Skipped, click to bring back:"
              : "Skipped this week, click to bring back:"}
          </span>
          {skipped.map((task) => (
            <button
              key={task.id}
              className="chip skipped"
              onClick={() => props.onRestore(task, dayKeys[0])}
            >
              {task.title}
            </button>
          ))}
        </div>
      )}
      <div className="scroller" ref={scroller}>
        <div
          className={`grid ${isDay ? "" : "week"}`}
          style={{ "--days": days.length } as CSSProperties}
        >
          <div className="day-head corner" />
          {days.map((date) => {
            const key = toDateKey(date);
            return (
              <div
                key={key}
                className={`day-head ${key === todayKey ? "today" : ""}`}
              >
                {isDay
                  ? DAY_NAMES[date.getDay()]
                  : DAY_NAMES[date.getDay()].slice(0, 3)}
                <button
                  aria-label={`Open ${date.toDateString()}`}
                  onClick={() => props.onOpenDay(date)}
                >
                  {date.getDate()}
                </button>
              </div>
            );
          })}
          <div className="hours">
            {HOURS.map((hour) => (
              <span key={hour} style={{ top: percent(hour * 60) }}>
                {formatTime(hour * 60)}
              </span>
            ))}
          </div>
          {days.map((date) => {
            const key = toDateKey(date);
            const placed = layOut(
              tasks
                .map((t) => taskOn(t, date, todayKey))
                .filter((t) => t !== null)
                .filter(isScheduled),
            );
            return (
              <div
                key={key}
                className="column"
                data-date={key}
                onClick={(e) => placeByClick(e, key)}
              >
                {place && <PrayerLines date={date} place={place} />}
                {placed.map((p) => (
                  <Block
                    key={p.task.id}
                    placed={p}
                    done={isDone(p.task, date)}
                    selected={p.task.id === selected?.id}
                    changed={changeOn(p.task, date) !== undefined}
                    dragging={p.task.id === preview?.task.id}
                    showDescription={isDay}
                    onPick={() => !wasDrop() && onPick(p.task, key)}
                    onDragStart={(e, mode) => begin(e, p.task, mode, key)}
                  />
                ))}
                {preview?.dateKey === key && (
                  <div
                    className={`block preview ${preview.task.kind}`}
                    style={{
                      top: percent(preview.start),
                      height: percent(preview.end - preview.start),
                    }}
                  >
                    <b>{preview.task.title}</b>{" "}
                    <span>
                      {formatTime(preview.start)} to {formatTime(preview.end)}
                    </span>
                  </div>
                )}
                {key === todayKey && <NowLine />}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

type BlockProps = {
  placed: Placed;
  done: boolean;
  selected: boolean;
  /** Has its own time on this day, different from the usual one. */
  changed: boolean;
  dragging: boolean;
  showDescription: boolean;
  onPick: () => void;
  onDragStart: (event: PointerEvent<HTMLElement>, mode: DragMode) => void;
};

function Block(props: BlockProps) {
  const { task, lane, lanes } = props.placed;
  const length = task.end - task.start;
  const classes = [
    "block",
    task.kind,
    length < 45 && "short",
    props.selected && "selected",
    props.done && "done",
    props.dragging && "dragging",
  ];

  return (
    <button
      className={classes.filter(Boolean).join(" ")}
      style={{
        top: percent(task.start),
        height: percent(length),
        left: `${(lane / lanes) * 100}%`,
        width: `${100 / lanes}%`,
      }}
      onPointerDown={(event) => {
        // On touch, the first tap selects, so swiping over tasks still scrolls.
        if (event.pointerType !== "mouse" && !props.selected) return;
        const onHandle = (event.target as HTMLElement).className === "handle";
        props.onDragStart(event, onHandle ? "resize" : "move");
      }}
      onClick={(event) => {
        event.stopPropagation();
        props.onPick();
      }}
    >
      <b>{task.title}</b>{" "}
      <span>
        {formatTime(task.start)} to {formatTime(task.end)}
        {props.changed && " (changed)"}
      </span>
      {props.showDescription && length >= 75 && task.description && (
        <span className="description">{previewOf(task.description)}</span>
      )}
      <span className="handle" />
    </button>
  );
}

/** Markers, not tasks: they can't be clicked, dragged or ticked off. */
function PrayerLines({ date, place }: { date: Date; place: Place }) {
  return prayersOn(date, place).map((prayer) => (
    <div
      key={prayer.name}
      className="prayer"
      style={{ top: percent(prayer.minutes) }}
    >
      <span>
        {prayer.name} {formatTime(prayer.minutes)}
      </span>
    </div>
  ));
}

function NowLine() {
  return <div className="now" style={{ top: percent(useMinutesNow()) }} />;
}
