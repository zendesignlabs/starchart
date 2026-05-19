import { describe, expect, it } from "vitest";

import { renderNodes } from "@/lib/renderNodes";

describe("renderNodes chartBlock", () => {
  it("uses standalone chart params for solar return blocks", () => {
    const html = renderNodes({
      type: "doc",
      content: [
        {
          type: "chartBlock",
          attrs: {
            personId: "person-123",
            chartBirthUTC: "2026-07-01T12:34:56.000Z",
            chartLat: 40.7128,
            chartLng: -74.006,
            chartLabel: "Solar Return 2026",
          },
        },
      ],
    });

    expect(html).toContain('/api/charts/svg?birthUTC=2026-07-01T12%3A34%3A56.000Z&lat=40.7128&lng=-74.006');
    expect(html).not.toContain("/api/people/person-123/chart-svg");
    expect(html).toContain('download="solar-return-chart.svg"');
  });

  it("falls back to person chart for natal blocks", () => {
    const html = renderNodes({
      type: "doc",
      content: [
        {
          type: "chartBlock",
          attrs: {
            personId: "person-123",
            chartLabel: "Birth Chart",
            chartDataAt: "2026-05-15T20:00:00.000Z",
          },
        },
      ],
    });

    expect(html).toContain('/api/people/person-123/chart-svg?v=2026-05-15T20%3A00%3A00.000Z');
    expect(html).toContain('download="natal-chart.svg"');
  });
});
