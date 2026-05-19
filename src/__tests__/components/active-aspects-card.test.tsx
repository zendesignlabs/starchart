import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";

// DASH-05 — ActiveAspectsCard rendering contract.
//
// Production paths under test (do NOT exist yet — Wave 0 RED):
//   - @/components/now/ActiveAspectsCard
//
// Component prop contract (recorded for the implementer of plan 11-13):
//   <ActiveAspectsCard data={...} isStale={boolean} error={Error | null} />
//   data shape mirrors /api/now/aspects-at-moment:
//     { aspects: [
//         { aspect, planetA, planetB, orb, direction: 'applying' | 'separating' },
//         ...
//       ] }
//   Empty result: data = { aspects: [] }.
import { ActiveAspectsCard } from "@/components/now/ActiveAspectsCard";

const unsortedFixture = {
  aspects: [
    { aspect: "trine", planetA: "Sun", planetB: "Jupiter", orb: 2.45, direction: "separating" as const },
    { aspect: "square", planetA: "Mars", planetB: "Saturn", orb: 0.78, direction: "applying" as const },
    { aspect: "sextile", planetA: "Venus", planetB: "Mercury", orb: 1.12, direction: "applying" as const },
    { aspect: "opposition", planetA: "Moon", planetB: "Pluto", orb: 3.91, direction: "separating" as const },
  ],
};

describe("ActiveAspectsCard (DASH-05)", () => {
  it("renders aspects sorted ascending by orb (tightest first)", () => {
    const { container } = render(
      <ActiveAspectsCard data={unsortedFixture} isStale={false} error={null} />,
    );
    // Find all rendered planet pair labels in DOM order.
    const text = container.textContent ?? "";
    const marsIdx = text.indexOf("Mars");
    const venusIdx = text.indexOf("Venus");
    const sunIdx = text.indexOf("Sun");
    const moonIdx = text.indexOf("Moon");
    // Expected order: Mars/Saturn (0.78) → Venus/Mercury (1.12) → Sun/Jupiter (2.45) → Moon/Pluto (3.91)
    expect(marsIdx).toBeGreaterThanOrEqual(0);
    expect(venusIdx).toBeGreaterThan(marsIdx);
    expect(sunIdx).toBeGreaterThan(venusIdx);
    expect(moonIdx).toBeGreaterThan(sunIdx);
  });

  it("renders empty state copy 'No tight aspects right now.' when aspects array is empty", () => {
    render(<ActiveAspectsCard data={{ aspects: [] }} isStale={false} error={null} />);
    expect(screen.getByText(/No tight aspects right now\./)).toBeInTheDocument();
  });

  it("applying rows render with bold weight (font-bold or font-700)", () => {
    const { container } = render(
      <ActiveAspectsCard data={unsortedFixture} isStale={false} error={null} />,
    );
    // The applying rows are Mars/Saturn and Venus/Mercury.
    const boldElems = Array.from(container.querySelectorAll("*")).filter((el) => {
      const cls = (el as HTMLElement).className;
      return typeof cls === "string" && /font-bold|font-700|font-\[700\]/.test(cls);
    });
    // At least one bold element should reference an applying-row planet.
    const boldText = boldElems.map((el) => el.textContent ?? "").join(" ");
    expect(boldText).toMatch(/Mars|Venus|Saturn|Mercury/);
  });

  it("renders cold-load skeleton when data prop is null", () => {
    const { container } = render(<ActiveAspectsCard data={null} isStale={false} error={null} />);
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
  });
});
