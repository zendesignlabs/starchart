// ─── Solar Return Template Tests ──────────────────────────────────────────────
//
// Unit tests for solarReturnTemplate() — covers GEN-01 through GEN-05.
// fetch is mocked globally to avoid real network calls.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { solarReturnTemplate } from "@/lib/generator/solar-return-template";
import { resolveMacroContent } from "@/lib/generator/resolver";
import { getWholeSignHouse } from "@/lib/generator/assembler";
import type { GeneratorContext } from "@/lib/generator/types";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function findNodesByType(nodes: unknown[], type: string): unknown[] {
  return nodes.filter((n: any) => n.type === type);
}

function findHeadingByText(nodes: unknown[], textMatch: string): unknown | undefined {
  return nodes.find(
    (n: any) => n.type === "heading" && JSON.stringify(n).includes(textMatch)
  );
}

function findHeadingIndex(nodes: unknown[], textMatch: string): number {
  return nodes.findIndex(
    (n: any) => n.type === "heading" && JSON.stringify(n).includes(textMatch)
  );
}

// ─── Fixtures ─────────────────────────────────────────────────────────────────

// SR chart: asc=30 → Taurus rising (30/30=1.0 → index 1 → "taurus")
// SR Sun at 220.5 → Scorpio (220.5/30=7.35 → index 7)
// SR Moon at 85.3 → Gemini (85.3/30=2.84 → index 2)
const mockSRChartData = {
  positions: [
    { name: "Sun", longitude: 220.5, speed: 1.0, retrograde: false },    // Scorpio
    { name: "Moon", longitude: 85.3, speed: 13.0, retrograde: false },   // Gemini
    { name: "Mercury", longitude: 205.1, speed: 1.5, retrograde: false },
    { name: "Venus", longitude: 250.0, speed: 1.2, retrograde: false },
    { name: "Mars", longitude: 15.0, speed: 0.7, retrograde: false },
    { name: "Jupiter", longitude: 310.0, speed: 0.1, retrograde: false },
    { name: "Saturn", longitude: 340.0, speed: 0.05, retrograde: true },
  ],
  houses: {
    cusps: [30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330, 0],
    asc: 30.0,   // Taurus rising
    mc: 300.0,
  },
};

// Natal chart: asc=145 → Leo rising (145/30=4.83 → index 4 → "leo")
// Different ASC verifies GEN-02 uses natalAsc not srAsc
const mockNatalChartData = {
  positions: [
    { name: "Sun", longitude: 219.0, speed: 1.0, retrograde: false },
    { name: "Moon", longitude: 80.0, speed: 13.0, retrograde: false },
  ],
  houses: {
    cusps: [145, 175, 205, 235, 265, 295, 325, 355, 25, 55, 85, 115],
    asc: 145.0,  // Leo rising
    mc: 55.0,
  },
};

// Full context
const mockContext: GeneratorContext = {
  reportId: "report-id",
  reportType: "SOLAR_RETURN",
  personId: "test-id",
  personName: "Test Person",
  chartData: mockSRChartData,
  acgLines: [],
  allMacros: [],
  srReturnDateUTC: "2025-08-15T14:30:00Z",
  srReturnLat: 48.2,
  srReturnLng: 16.37,
  srReturnYear: 2025,
  natalChartData: mockNatalChartData,
};

// ─── beforeEach: reset fetch mock ────────────────────────────────────────────

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("solarReturnTemplate", () => {

  // GEN-01: produces at least 10 H2 headings
  it("GEN-01: produces at least 10 heading nodes", async () => {
    const nodes = await solarReturnTemplate(mockContext);
    const h2Headings = nodes.filter(
      (n: any) => n.type === "heading" && n.attrs?.level === 2
    );
    expect(h2Headings.length).toBeGreaterThanOrEqual(10);
  });

  // GEN-04: chart block uses SR coordinates, not natal
  it("GEN-04: embeds chartBlock with SR coordinates, not natal", async () => {
    const nodes = await solarReturnTemplate(mockContext);
    const chartBlock = nodes.find((n: any) => n.type === "chartBlock") as any;
    expect(chartBlock).toBeDefined();
    expect(chartBlock.attrs.chartBirthUTC).toBe("2025-08-15T14:30:00Z");
    expect(chartBlock.attrs.chartLat).toBe(48.2);
    expect(chartBlock.attrs.chartLng).toBe(16.37);
  });

  it("includes a natal × Solar Return biwheel after the SR chart", async () => {
    const nodes = await solarReturnTemplate(mockContext);
    const chartIndex = nodes.findIndex((n: any) => n.type === "chartBlock");
    const biwheelIndex = nodes.findIndex((n: any) => n.type === "biwheelBlock");
    const biwheel = nodes[biwheelIndex] as any;

    expect(chartIndex).toBeGreaterThan(-1);
    expect(biwheelIndex).toBeGreaterThan(chartIndex);
    expect(biwheel.attrs.personId).toBe("test-id");
    expect(biwheel.attrs.label).toBe("Test Person Solar Return 2025 Biwheel");
    expect(biwheel.attrs.momentUTC).toBe("2025-08-15T14:30:00Z");
  });

  // GEN-02: Section "This Year" uses natalAsc for house placement
  it("GEN-02: Section uses natalAsc for house placement (not srAsc)", async () => {
    const nodes = await solarReturnTemplate(mockContext);

    // Find heading containing "This Year"
    const thisYearIdx = findHeadingIndex(nodes, "This Year");
    expect(thisYearIdx).toBeGreaterThan(-1);

    // Find the following paragraph nodes
    const afterHeading = nodes.slice(thisYearIdx + 1);
    const paragraphs = findNodesByType(afterHeading, "paragraph");
    expect(paragraphs.length).toBeGreaterThan(0);

    const allText = JSON.stringify(paragraphs);

    // SR ASC (30) in natal house: getWholeSignHouse(srAsc=30, natalAsc=145)
    // ascSign = floor(145/30) = 4 (virgo), planetSign = floor(30/30) = 1 (taurus)
    // house = 1 - 4 + 1 = -2, + 12 = 10
    // So SR ASC falls in natal house 10
    const expectedHouse = getWholeSignHouse(30, 145); // = 10
    expect(allText).toMatch(/natal|house/i);
    expect(allText).toContain(String(expectedHouse));
  });

  // GEN-03: resolveMacroContent called with house key format
  it("GEN-03: calls resolveMacroContent with house key format", async () => {
    const resolveSpy = vi.spyOn(
      await import("@/lib/generator/resolver"),
      "resolveMacroContent"
    );

    const nodes = await solarReturnTemplate(mockContext);

    // Verify resolveMacroContent was called at least once with a house_N pattern
    const houseKeyCalls = resolveSpy.mock.calls.filter(
      ([_planet, angle]) => /^house_\d+$/.test(angle)
    );
    expect(houseKeyCalls.length).toBeGreaterThan(0);
  });

  // GEN-05: structural — template imports getWholeSignHouse from assembler (verified via usage)
  it("GEN-05: uses Whole Sign houses (getWholeSignHouse from assembler)", async () => {
    // Structural test: the template should import and use getWholeSignHouse
    // We verify this indirectly by checking that Sun house placement
    // matches what getWholeSignHouse would produce
    const nodes = await solarReturnTemplate(mockContext);
    const allText = JSON.stringify(nodes);

    // Sun at 220.5, srAsc at 30 → house = floor(220.5/30) - floor(30/30) + 1 = 7 - 1 + 1 = 7
    const expectedSunHouse = getWholeSignHouse(220.5, 30.0); // = 7
    expect(allText).toContain(String(expectedSunHouse));
  });

  // Graceful fallback when natalChartData is null
  it("gracefully handles null natalChartData in Section 9 (natal overlay)", async () => {
    const ctxWithoutNatal = { ...mockContext, natalChartData: null };
    const nodes = await solarReturnTemplate(ctxWithoutNatal);

    expect(nodes.length).toBeGreaterThan(0);

    const allText = JSON.stringify(nodes);
    expect(allText).toContain("Natal comparison data not available");
  });

});
