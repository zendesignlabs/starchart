"use client";

/**
 * Unit segmented control — Hour / Day / Week.
 * ARIA radiogroup. Selected segment renders bg-accent-yellow.
 * UI-SPEC §"Unit segmented control" — locked geometry.
 */

type TickSpeed = "1h" | "1d" | "1w";

type Props = {
  value: TickSpeed;
  onChange: (v: TickSpeed) => void;
};

const OPTIONS: ReadonlyArray<{
  value: TickSpeed;
  visibleLabel: string;
  ariaLabel: string;
}> = [
  { value: "1h", visibleLabel: "Hour", ariaLabel: "Step by hour" },
  { value: "1d", visibleLabel: "Day", ariaLabel: "Step by day" },
  { value: "1w", visibleLabel: "Week", ariaLabel: "Step by week" },
];

export function UnitSegmented({ value, onChange }: Props) {
  return (
    <>
      <span className="sr-only" id="unit-segmented-label">
        Step unit
      </span>
      <div
        role="radiogroup"
        aria-labelledby="unit-segmented-label"
        className="inline-flex border-2 border-border-black"
      >
        {OPTIONS.map((opt, idx) => {
          const selected = opt.value === value;
          const isLast = idx === OPTIONS.length - 1;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={opt.ariaLabel}
              onClick={() => onChange(opt.value)}
              className={`px-3 py-1.5 text-xs font-bold uppercase tracking-wider transition-colors ${
                isLast ? "" : "border-r-2 border-border-black"
              } ${
                selected
                  ? "bg-accent-yellow text-text-primary"
                  : "bg-background-primary hover:bg-background-secondary"
              }`}
            >
              {opt.visibleLabel}
            </button>
          );
        })}
      </div>
    </>
  );
}
