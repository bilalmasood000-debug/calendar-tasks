import { timeProgress, type Period } from "@/lib/calendar";

/** How much of the week, month and year has gone. */
export function TimeOverview({ today }: { today: Date }) {
  const { week, month, year } = timeProgress(today);
  const monthsBefore = today.getMonth();

  return (
    <section className="overview" aria-label="Time passed">
      <Card
        title="This week"
        period={week}
        fills={daysAsFills(week)}
        labels={[..."MTWTFSS"]}
      />
      <Card
        title={today.toLocaleDateString("en-GB", { month: "long" })}
        period={month}
        fills={daysAsFills(month)}
        labels={Array.from({ length: month.total }, (_, i) =>
          i % 7 === 0 ? String(i + 1) : "",
        )}
      />
      <Card
        title={String(today.getFullYear())}
        period={year}
        fills={Array.from({ length: 12 }, (_, i) => {
          if (i === monthsBefore) return month.day / month.total;
          return i < monthsBefore ? 1 : 0;
        })}
        current={monthsBefore}
        labels={[..."JFMAMJJASOND"]}
      />
    </section>
  );
}

const daysAsFills = ({ day, total }: Period) =>
  Array.from({ length: total }, (_, i) => (i < day ? 1 : 0));

type CardProps = {
  title: string;
  period: Period;
  /** How full each segment is, 0 to 1. */
  fills: number[];
  labels: string[];
  /** The segment that holds today. Defaults to today's day. */
  current?: number;
};

function Card({ title, period, fills, labels, current }: CardProps) {
  const { day, total } = period;
  const left = total - day;
  const now = current ?? day - 1;
  return (
    <div>
      <h2>{title}</h2>
      <p>
        <b>
          Day {day} of {total}
        </b>
        <span>
          {day - 1} passed, {left} left
        </span>
      </p>
      <ol aria-hidden="true">
        {fills.map((fill, i) => (
          <li key={i} className={i === now ? "now-segment" : ""}>
            <i>
              <i style={{ width: `${fill * 100}%` }} />
            </i>
            {labels[i]}
          </li>
        ))}
      </ol>
    </div>
  );
}
