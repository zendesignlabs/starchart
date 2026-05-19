import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";

// DASH-03 — SkyNowCard rendering contract.
//
// Production paths under test (do NOT exist yet — Wave 0 RED):
//   - @/components/now/SkyNowCard
//
// Component prop contract (recorded for the implementer of plan 11-11):
//   <SkyNowCard data={...} isStale={boolean} error={Error | null} />
//   data is null during cold load (skeleton renders).
//   data shape mirrors /api/now/moment-chart response (see REQUIREMENTS DASH-03):
//     {
//       sun: { sign, degree, minutes },
//       moon: { sign, degree, minutes, phaseGlyph, phaseName },
//       voc: { active, untilUTC } | null,
//       retrogrades: ['Mercury', 'Saturn'],
//       positions: [{ planet, sign, degree }, ...]   // Mercury through Saturn minimum
//     }
import { SkyNowCard } from "@/components/now/SkyNowCard";

const fixture = {
  sun: { sign: "Aries", degree: 7, minutes: 14 },
  moon: {
    sign: "Cancer",
    degree: 22,
    minutes: 3,
    phaseGlyph: "🌒",
    phaseName: "Waxing Crescent",
  },
  voc: null,
  retrogrades: ["Mercury", "Saturn"],
  positions: [
    { planet: "Mercury", sign: "Pis", degree: 28 },
    { planet: "Venus", sign: "Tau", degree: 4 },
    { planet: "Mars", sign: "Sag", degree: 19 },
    { planet: "Jupiter", sign: "Gem", degree: 11 },
    { planet: "Saturn", sign: "Pis", degree: 17 },
  ],
};

describe("SkyNowCard (DASH-03)", () => {
  it("renders Sun sign and degree from fixture", () => {
    render(<SkyNowCard data={fixture} isStale={false} error={null} />);
    expect(screen.getByText(/Aries/)).toBeInTheDocument();
    expect(screen.getByText(/7°/)).toBeInTheDocument();
  });

  it("renders Moon sign, degree, and phase from fixture", () => {
    render(<SkyNowCard data={fixture} isStale={false} error={null} />);
    expect(screen.getByText(/Cancer/)).toBeInTheDocument();
    expect(screen.getByText(/22°/)).toBeInTheDocument();
    expect(screen.getByText(/Waxing Crescent/)).toBeInTheDocument();
  });

  it("renders retrograde callouts as ℞ {planet}", () => {
    render(<SkyNowCard data={fixture} isStale={false} error={null} />);
    expect(screen.getByText(/℞.*Mercury/)).toBeInTheDocument();
    expect(screen.getByText(/℞.*Saturn/)).toBeInTheDocument();
  });

  it("renders positions strip (Mercury–Saturn minimum)", () => {
    render(<SkyNowCard data={fixture} isStale={false} error={null} />);
    // Each planet appears at least once in the strip.
    expect(screen.getAllByText(/Mercury/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Venus/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Jupiter/).length).toBeGreaterThanOrEqual(1);
  });

  it("renders cold-load skeleton when data prop is null", () => {
    const { container } = render(<SkyNowCard data={null} isStale={false} error={null} />);
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  it("applies opacity-70 wrapper class when isStale prop is true", () => {
    const { container } = render(<SkyNowCard data={fixture} isStale={true} error={null} />);
    const stale = container.querySelector(".opacity-70");
    expect(stale).not.toBeNull();
  });
});
