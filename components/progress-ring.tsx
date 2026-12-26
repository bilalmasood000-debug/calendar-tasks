/** Decorative: the same numbers are written next to it. Value is 0 to 1. */
export function ProgressRing({ value }: { value: number }) {
  return (
    <svg className="ring" viewBox="0 0 58 58" aria-hidden="true">
      <circle cx="29" cy="29" r="24" />
      {value > 0 && (
        <circle
          cx="29"
          cy="29"
          r="24"
          pathLength="100"
          strokeDasharray={`${value * 100} 100`}
        />
      )}
    </svg>
  );
}
