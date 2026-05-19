// ─── Relocation Template Tests ─────────────────────────────────────────────
//
// Unit tests for relocationTemplate() — covers RELC-01 through RELC-05.
// fetch is mocked globally to avoid real network calls.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { relocationTemplate } from "@/lib/generator/relocation-template";
import type { GeneratorContext, AcgLine } from "@/lib/generator/types";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function findNodesByType(nodes: unknown[], type: string): unknown[] {
  return nodes.filter((n: any) => n.type === type);
}

function findHeadingIndex(nodes: unknown[], textMatch: string): number {
  return nodes.findIndex(
    (n: any) => n.type === "heading" && JSON.stringify(n).includes(textMatch)
  );
}

// ─── Fixtures ─────────────────────────────────────────────────────────────────

// asc=145 → Leo rising (145/30=4.83 → index 4 → "leo")
// Sun at 220.5 → Scorpio (220.5/30=7.35 → index 7)
// Moon at 85.3  → Gemini (85.3/30=2.84  → index 2)
const mockChartData = {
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
    cusps: [145, 175, 205, 235, 265, 295, 325, 355, 25, 55, 85, 115],
    asc: 145.0,
    mc: 55.0,
  },
};

// asc=280 → Capricorn rising (280/30=9.33 → index 9 → "capricorn")
// Same positions but different Asc/MC — simulates full Asc sign change (Leo → Capricorn)
const mockRelocatedChartData = {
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
    cusps: [280, 310, 340, 10, 40, 70, 100, 130, 160, 190, 220, 250],
    asc: 280.0,   // Capricorn rising
    mc: 190.0,
  },
};

// Two lines near Los Angeles — Venus AC and Mars MC
const nearLine1: AcgLine = {
  planet: "venus",
  lineType: "AC",
  coordinates: [[-118.24, 34.05], [-118.1, 34.5]] as [number, number][],
  color: "#ff69b4",
  weight: 2,
  dashed: false,
  visible: true,
};

const nearLine2: AcgLine = {
  planet: "mars",
  lineType: "MC",
  coordinates: [[-117.5, 33.8], [-118.0, 34.2]] as [number, number][],
  color: "#ff0000",
  weight: 2,
  dashed: false,
  visible: true,
};

// One line far from Los Angeles — Jupiter AC near Tokyo
const farLine: AcgLine = {
  planet: "jupiter",
  lineType: "AC",
  coordinates: [[139.7, 35.7], [140.0, 36.5]] as [number, number][],
  color: "#0000ff",
  weight: 1,
  dashed: false,
  visible: true,
};

// Full context — relocation city is Los Angeles
function makeContext(overrides: Partial<GeneratorContext> = {}): GeneratorContext {
  return {
    reportId: "test-reloc-report-1",
    reportType: "RELOCATION",
    personId: "person-1",
    personName: "Test Person",
    chartData: mockChartData,
    acgLines: [nearLine1, nearLine2, farLine],
    allMacros: [], // empty library → all sections use fallback prose
    location: { lat: 34.05, lng: -118.24, name: "Los Angeles" },
    ...overrides,
  };
}

// Mock fetch: routes by URL
function makeFetchMock(relocFails = false) {
  return vi.fn((url: string, _opts?: RequestInit) => {
    if (url.includes("/api/cities/near-line")) {
      return Promise.resolve({
        ok: true,
        json: () =>
          Promise.resolve({
            clusters: [
              {
                label: "Venus AC",
                cities: [{ name: "Los Angeles", country: "USA", population: 3900000 }],
              },
            ],
          }),
      } as Response);
    }

    if (url.includes("/api/charts/calculate")) {
      if (relocFails) {
        return Promise.resolve({ ok: false, json: () => Promise.resolve({}) } as Response);
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ chartData: mockRelocatedChartData }),
      } as Response);
    }

    if (url.includes("/api/people/person-1")) {
      return Promise.resolve({
        ok: true,
        json: () =>
          Promise.resolve({
            birthDatetime: "1990-06-15T12:00:00.000Z",
            birthLat: 48.2,
            birthLng: 16.4,
          }),
      } as Response);
    }

    // Default: ok but empty
    return Promise.resolve({
      ok: true,
      json: () => Promise.resolve({}),
    } as Response);
  });
}

// ─── beforeEach: reset fetch mock ────────────────────────────────────────────

beforeEach(() => {
  vi.stubGlobal("fetch", makeFetchMock());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("relocationTemplate", () => {

  // RELC-01: Place-first intro
  it("RELC-01: includes place-first intro with location name and Asc shift", async () => {
    const nodes = await relocationTemplate(makeContext());

    // Find heading containing "What Changes"
    const introIdx = findHeadingIndex(nodes, "What Changes");
    expect(introIdx).toBeGreaterThan(-1);

    // Heading should include the location name
    const introHeading = nodes[introIdx] as any;
    const introHeadingText = JSON.stringify(introHeading);
    expect(introHeadingText).toContain("Los Angeles");

    // Nodes after intro heading should mention natal Asc (Leo) and relocated Asc (Capricorn)
    const afterIntro = nodes.slice(introIdx + 1);
    const paragraphs = findNodesByType(afterIntro, "paragraph");
    const allText = JSON.stringify(paragraphs);

    expect(allText).toContain("Leo");
    expect(allText).toContain("Capricorn");
  });

  // RELC-02: Core orientation with relocated Asc, ruler, house shifts
  it("RELC-02: includes relocated core orientation with Asc, ruler, Sun/Moon shifts", async () => {
    const nodes = await relocationTemplate(makeContext());

    // Find heading "Your Orientation in Los Angeles"
    const coreIdx = findHeadingIndex(nodes, "Your Orientation in Los Angeles");
    expect(coreIdx).toBeGreaterThan(-1);

    const afterCore = nodes.slice(coreIdx + 1);

    // Find H3 headings in core orientation section (before next H2)
    const nextH2Idx = afterCore.findIndex(
      (n: any) => n.type === "heading" && n.attrs?.level === 2
    );
    const coreSection = nextH2Idx > -1 ? afterCore.slice(0, nextH2Idx) : afterCore;

    const h3Headings = coreSection.filter(
      (n: any) => n.type === "heading" && n.attrs?.level === 3
    ) as any[];

    // Asc changed Leo→Capricorn, so expect an H3 for "Relocated Rising"
    const h3Text = JSON.stringify(h3Headings);
    expect(h3Text).toContain("Relocated Rising");
    expect(h3Text).toContain("Capricorn");

    // Sun and/or Moon should have shifted houses (Leo asc=145 → Cap asc=280)
    // At least one house shift H3 heading expected
    const hasHouseShift = h3Text.includes("Sun:") || h3Text.includes("Moon:");
    expect(hasHouseShift).toBe(true);
  });

  // RELC-03: Local angle and house-shift specificity
  it("RELC-03: includes local angles and full planet house-shift details", async () => {
    const nodes = await relocationTemplate(makeContext());

    const anglesIdx = findHeadingIndex(nodes, "Local Angles in Los Angeles");
    expect(anglesIdx).toBeGreaterThan(-1);

    const shiftsIdx = findHeadingIndex(nodes, "Planetary House Shifts in Los Angeles");
    expect(shiftsIdx).toBeGreaterThan(anglesIdx);

    const shiftText = JSON.stringify(nodes.slice(shiftsIdx + 1));
    expect(shiftText).toContain("Sun: 4th → 11th house");
    expect(shiftText).toContain("Moon: 11th → 6th house");
    expect(shiftText).toContain("Mercury:");
    expect(shiftText).toContain("local");
  });

  // RELC-04: ACG section with MapBlock and LineCallout
  it("RELC-04: includes ACG section with MapBlock and LineCallout nodes", async () => {
    const nodes = await relocationTemplate(makeContext());

    // Find heading containing "Astrocartography"
    const acgIdx = findHeadingIndex(nodes, "Astrocartography");
    expect(acgIdx).toBeGreaterThan(-1);

    const afterAcg = nodes.slice(acgIdx + 1);

    // mapBlock must be present
    const mapBlocks = findNodesByType(afterAcg, "mapBlock");
    expect(mapBlocks.length).toBeGreaterThanOrEqual(1);

    // lineCallout nodes should appear (nearLine1 and nearLine2 are near Los Angeles)
    const lineCallouts = findNodesByType(afterAcg, "lineCallout");
    expect(lineCallouts.length).toBeGreaterThanOrEqual(1);
  });

  // RELC-04: Parans near relocation
  it("RELC-04: includes parans section near relocation", async () => {
    const nodes = await relocationTemplate(makeContext());

    // Find heading containing "Parans Near"
    const paransIdx = findHeadingIndex(nodes, "Parans Near");
    expect(paransIdx).toBeGreaterThan(-1);

    // Should have cityCallout or fallback paragraph after parans heading
    const afterParans = nodes.slice(paransIdx + 1);
    const nextH2Idx = afterParans.findIndex(
      (n: any) => n.type === "heading" && n.attrs?.level === 2
    );
    const paransSection = nextH2Idx > -1 ? afterParans.slice(0, nextH2Idx) : afterParans;

    const cityCallouts = findNodesByType(paransSection, "cityCallout");
    const paragraphs = findNodesByType(paransSection, "paragraph");

    // Either cityCallout nodes or fallback paragraphs must be present
    expect(cityCallouts.length + paragraphs.length).toBeGreaterThanOrEqual(1);
  });

  // RELC-05: Comparison section
  it("RELC-05: includes comparison section referencing natal vs relocated differences", async () => {
    const nodes = await relocationTemplate(makeContext());

    // Find heading containing "Shifts Your Emphasis"
    const compIdx = findHeadingIndex(nodes, "Shifts Your Emphasis");
    expect(compIdx).toBeGreaterThan(-1);

    // Section heading should mention the location
    const compHeading = nodes[compIdx] as any;
    expect(JSON.stringify(compHeading)).toContain("Los Angeles");

    // Paragraphs after comparison heading should reference natal vs relocated differences
    const afterComp = nodes.slice(compIdx + 1);
    const nextH2Idx = afterComp.findIndex(
      (n: any) => n.type === "heading" && n.attrs?.level === 2
    );
    const compSection = nextH2Idx > -1 ? afterComp.slice(0, nextH2Idx) : afterComp;

    const paragraphs = findNodesByType(compSection, "paragraph");
    expect(paragraphs.length).toBeGreaterThanOrEqual(1);

    // Should mention Leo (natal) and Capricorn (relocated) — Asc sign change
    const compText = JSON.stringify(paragraphs);
    expect(compText).toContain("Leo");
    expect(compText).toContain("Capricorn");
    expect(JSON.stringify(compSection)).toContain("Most Concrete House Shifts");
  });

  // RELC-06: Synthesis section
  it("RELC-06: closes with synthesis section", async () => {
    const nodes = await relocationTemplate(makeContext());

    const synthesisIdx = findHeadingIndex(nodes, "Putting It Together");
    expect(synthesisIdx).toBeGreaterThan(-1);

    const afterSynthesis = nodes.slice(synthesisIdx + 1);
    const paragraphs = findNodesByType(afterSynthesis, "paragraph");
    expect(paragraphs.length).toBeGreaterThanOrEqual(1);

    // Synthesis should reference location name
    const synthText = JSON.stringify(paragraphs);
    expect(synthText).toContain("Los Angeles");
  });

  // Determinism
  it("produces identical output for identical inputs", async () => {
    const ctx = makeContext();
    const run1 = await relocationTemplate(ctx);
    const run2 = await relocationTemplate(ctx);
    expect(JSON.stringify(run1)).toBe(JSON.stringify(run2));
  });

  // Graceful fallback when relocated chart fetch fails
  it("handles relocated chart fetch failure gracefully", async () => {
    // Override fetch to fail on /api/charts/calculate
    vi.stubGlobal("fetch", makeFetchMock(true));

    const ctx = makeContext();
    // Should not throw — template still produces output
    let nodes: unknown[] = [];
    await expect(
      relocationTemplate(ctx).then(n => { nodes = n; return n; })
    ).resolves.toBeDefined();

    // Should still produce nodes (using natal fallback)
    expect(nodes.length).toBeGreaterThan(0);

    // Should include a note paragraph about the failed calculation
    const noteText = JSON.stringify(nodes);
    expect(noteText).toContain("could not be calculated");
  });

  // Fetch called for relocated chart calculation
  it("calls fetch for relocated chart calculation", async () => {
    const ctx = makeContext();
    await relocationTemplate(ctx);

    const urls = vi.mocked(fetch).mock.calls.map(call => call[0] as string);
    expect(urls.some(url => url.includes("/api/charts/calculate"))).toBe(true);
  });

  // Section ordering
  it("outputs sections in correct order: Title > Birth Chart > Relocated Chart > Intro > Core > Angles > Shifts > ACG > Comparison > Synthesis", async () => {
    const nodes = await relocationTemplate(makeContext());

    const h1Idx = nodes.findIndex(
      (n: any) => n.type === "heading" && n.attrs?.level === 1
    );
    const birthChartIdx = findHeadingIndex(nodes, "Birth Chart");
    const relocatedChartIdx = findHeadingIndex(nodes, "Relocated Chart");
    const introIdx = findHeadingIndex(nodes, "What Changes");
    const coreIdx = findHeadingIndex(nodes, "Your Orientation in Los Angeles");
    const anglesIdx = findHeadingIndex(nodes, "Local Angles in Los Angeles");
    const shiftsIdx = findHeadingIndex(nodes, "Planetary House Shifts in Los Angeles");
    const acgIdx = findHeadingIndex(nodes, "Astrocartography Near");
    const compIdx = findHeadingIndex(nodes, "Shifts Your Emphasis");
    const synthesisIdx = findHeadingIndex(nodes, "Putting It Together");

    expect(h1Idx).toBeGreaterThan(-1);
    expect(birthChartIdx).toBeGreaterThan(h1Idx);
    expect(relocatedChartIdx).toBeGreaterThan(birthChartIdx);
    expect(introIdx).toBeGreaterThan(relocatedChartIdx);
    expect(coreIdx).toBeGreaterThan(introIdx);
    expect(anglesIdx).toBeGreaterThan(coreIdx);
    expect(shiftsIdx).toBeGreaterThan(anglesIdx);
    expect(acgIdx).toBeGreaterThan(shiftsIdx);
    expect(compIdx).toBeGreaterThan(acgIdx);
    expect(synthesisIdx).toBeGreaterThan(compIdx);
  });

});
