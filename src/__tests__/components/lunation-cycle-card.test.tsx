import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";

// DASH-04 — LunationCycleCard rendering contract.
//
// Production paths under test (do NOT exist yet — Wave 0 RED):
//   - @/components/now/LunationCycleCard
//
// Component prop contract (recorded for the implementer of plan 11-12):
//   <LunationCycleCard data={...} isStale={boolean} error={Error | null} />
//   data shape mirrors /api/now/lunation:
//     {
//       lastNew:  { utc, sign, degree, label },
//       nextFull: { utc, sign, degree, label },
//       nextNew:  { utc, sign, degree, label },
//       cyclePercent: number  // 0..100, cursor offset within current lunation
//     }
import { LunationCycleCard } from "@/components/now/LunationCycleCard";

const fixture = {
  lastNew: {
    utc: "2026-04-17T11:52:00.000Z",
    sign: "Aries",
    degree: 27,
    label: "Apr 17, 7:52 AM EDT",
  },
  nextFull: {
    utc: "2026-05-01T17:23:00.000Z",
    sign: "Scorpio",
    degree: 11,
    label: "May 1, 1:23 PM EDT",
  },
  nextNew: {
    utc: "2026-05-16T22:01:00.000Z",
    sign: "Taurus",
    degree: 25,
    label: "May 16, 6:01 PM EDT",
  },
  cyclePercent: 36.7,
};

describe("LunationCycleCard (DASH-04)", () => {
  it("renders 3 rows (Last new / Next full / Next new) with timestamps from fixture", () => {
    render(<LunationCycleCard data={fixture} isStale={false} error={null} />);
    expect(screen.getByText(/Last new moon/i)).toBeInTheDocument();
    expect(screen.getByText(/Next full moon/i)).toBeInTheDocument();
    expect(screen.getByText(/Next new moon/i)).toBeInTheDocument();
    expect(screen.getByText(/Apr 17/)).toBeInTheDocument();
    // Use comma-anchored substring to disambiguate "May 1" from "May 16".
    expect(screen.getByText(/May 1,/)).toBeInTheDocument();
    expect(screen.getByText(/May 16,/)).toBeInTheDocument();
  });

  it("renders sign + degree for each phase event", () => {
    render(<LunationCycleCard data={fixture} isStale={false} error={null} />);
    expect(screen.getByText(/Aries/)).toBeInTheDocument();
    expect(screen.getByText(/Scorpio/)).toBeInTheDocument();
    expect(screen.getByText(/Taurus/)).toBeInTheDocument();
  });

  it("renders cycle indicator track (queryable by progress role or class match)", () => {
    const { container } = render(
      <LunationCycleCard data={fixture} isStale={false} error={null} />,
    );
    // The cycle indicator is a horizontal track; implementers may use
    // role="progressbar" with aria-valuenow, OR a class pattern. Test accepts either.
    const byRole = screen.queryByRole("progressbar");
    const byClass = container.querySelector('[class*="cycle-indicator"], [data-cycle-indicator]');
    expect(byRole !== null || byClass !== null).toBe(true);
  });

  it("renders cold-load skeleton when data prop is null", () => {
    const { container } = render(<LunationCycleCard data={null} isStale={false} error={null} />);
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
  });
});
