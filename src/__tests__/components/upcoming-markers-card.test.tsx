import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";

// DASH-06 — UpcomingMarkersCard rendering contract.
//
// Production paths under test (do NOT exist yet — Wave 0 RED):
//   - @/components/now/UpcomingMarkersCard
//
// Component prop contract (recorded for the implementer of plan 11-14):
//   <UpcomingMarkersCard data={...} isStale={boolean} error={Error | null} />
//   data shape mirrors /api/now/upcoming-markers:
//     { markers: [
//         { type: 'ingress' | 'station' | 'eclipse' | 'aspect', utc, label },
//         ...
//       ] }
//   Empty result: data = { markers: [] }.
import { UpcomingMarkersCard } from "@/components/now/UpcomingMarkersCard";

const fixture = {
  markers: [
    { type: "ingress" as const, utc: "2026-04-30T14:23:00.000Z", label: "Sun ingresses Taurus" },
    { type: "station" as const, utc: "2026-05-04T08:11:00.000Z", label: "Mercury stations direct" },
    { type: "eclipse" as const, utc: "2026-05-12T19:55:00.000Z", label: "Solar eclipse — Taurus 22°" },
    { type: "aspect" as const, utc: "2026-05-18T03:09:00.000Z", label: "Jupiter conjunct Saturn" },
  ],
};

describe("UpcomingMarkersCard (DASH-06)", () => {
  it("renders markers in chronological DOM order from fixture", () => {
    const { container } = render(
      <UpcomingMarkersCard data={fixture} isStale={false} error={null} />,
    );
    const text = container.textContent ?? "";
    const sunIdx = text.indexOf("Sun ingresses");
    const mercIdx = text.indexOf("Mercury stations");
    const eclIdx = text.indexOf("Solar eclipse");
    const jupIdx = text.indexOf("Jupiter conjunct");
    expect(sunIdx).toBeGreaterThanOrEqual(0);
    expect(mercIdx).toBeGreaterThan(sunIdx);
    expect(eclIdx).toBeGreaterThan(mercIdx);
    expect(jupIdx).toBeGreaterThan(eclIdx);
  });

  it("container has max-h-[400px] and overflow-y-auto classes", () => {
    const { container } = render(
      <UpcomingMarkersCard data={fixture} isStale={false} error={null} />,
    );
    const scroller = container.querySelector(".max-h-\\[400px\\]");
    expect(scroller).not.toBeNull();
    // Same element (or an ancestor wrapping the scroller) must declare overflow-y-auto.
    const overflow = container.querySelector(".overflow-y-auto");
    expect(overflow).not.toBeNull();
  });

  it("renders empty state copy 'No markers in the next 30 days.' when markers array is empty", () => {
    render(<UpcomingMarkersCard data={{ markers: [] }} isStale={false} error={null} />);
    expect(screen.getByText(/No markers in the next 30 days\./)).toBeInTheDocument();
  });

  it("renders cold-load skeleton when data prop is null", () => {
    const { container } = render(
      <UpcomingMarkersCard data={null} isStale={false} error={null} />,
    );
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
  });
});
