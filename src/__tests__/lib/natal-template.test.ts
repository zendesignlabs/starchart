// ─── Natal Template Tests ──────────────────────────────────────────────────────
//
// Unit tests for natalTemplate() — covers NATL-01 through NATL-06.
// fetch is mocked globally to avoid real network calls.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { natalTemplate } from "@/lib/generator/natal-template";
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
  aspects: [
    { planet1: "Mars", planet2: "Jupiter", type: "sextile", orb: 1.4, applying: true },
    { planet1: "Sun", planet2: "Moon", type: "square", orb: 3.2, applying: false },
  ],
};

// Two lines near Vienna (birthplace) — Venus AC and Mars MC
const nearLine1: AcgLine = {
  planet: "venus",
  lineType: "AC",
  coordinates: [[16.4, 48.2], [16.5, 49.0]] as [number, number][],
  color: "#ff69b4",
  weight: 2,
  dashed: false,
  visible: true,
};

const nearLine2: AcgLine = {
  planet: "mars",
  lineType: "MC",
  coordinates: [[15.0, 47.5], [15.5, 48.8]] as [number, number][],
  color: "#ff0000",
  weight: 2,
  dashed: false,
  visible: true,
};

// One line far from Vienna — Jupiter AC near Tokyo
const farLine: AcgLine = {
  planet: "jupiter",
  lineType: "AC",
  coordinates: [[139.7, 35.7], [140.0, 36.5]] as [number, number][],
  color: "#0000ff",
  weight: 1,
  dashed: false,
  visible: true,
};

// Full context — birthplace is Vienna area
function makeContext(overrides: Partial<GeneratorContext> = {}): GeneratorContext {
  return {
    reportId: "test-report-1",
    reportType: "NATAL",
    personId: "person-1",
    personName: "Test Person",
    chartData: mockChartData,
    acgLines: [nearLine1, nearLine2, farLine],
    allMacros: [], // empty library → all sections use fallback prose
    birthLat: 48.2,  // Vienna
    birthLng: 16.4,
    ...overrides,
  };
}

// Mock fetch: POST /api/cities/near-line returns one cluster
function makeFetchMock() {
  return vi.fn((_url: string, _opts?: RequestInit) =>
    Promise.resolve({
      ok: true,
      json: () =>
        Promise.resolve({
          clusters: [
            {
              label: "Venus AC",
              cities: [{ name: "Vienna", country: "Austria", population: 1900000 }],
            },
          ],
        }),
    } as Response)
  );
}

// ─── beforeEach: reset fetch mock ────────────────────────────────────────────

beforeEach(() => {
  vi.stubGlobal("fetch", makeFetchMock());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("natalTemplate", () => {

  // Framing: About This Report block
  it("includes 'About This Report' framing block before the Birth Chart table", async () => {
    const nodes = await natalTemplate(makeContext());

    const aboutIdx = findHeadingIndex(nodes, "About This Report");
    const birthChartIdx = findHeadingIndex(nodes, "Birth Chart");

    expect(aboutIdx).toBeGreaterThan(-1);
    expect(birthChartIdx).toBeGreaterThan(aboutIdx);

    // Two framing paragraphs follow the heading
    const afterAbout = nodes.slice(aboutIdx + 1, birthChartIdx);
    const aboutParas = findNodesByType(afterAbout, "paragraph");
    expect(aboutParas.length).toBeGreaterThanOrEqual(2);

    const aboutText = JSON.stringify(aboutParas);
    expect(aboutText).toContain("portrait");
    expect(aboutText).toContain("not a fate");
  });

  // NATL-01: At a Glance — thesis + bullet-list triad
  it("NATL-01: opens with synoptic 'at a Glance' triad of Rising/Sun/Moon", async () => {
    const nodes = await natalTemplate(makeContext());

    // Find heading "at a Glance" (the per-person variant)
    const introIdx = findHeadingIndex(nodes, "at a Glance");
    expect(introIdx).toBeGreaterThan(-1);

    // Nodes after intro heading should contain Leo (Asc), Scorpio (Sun), Gemini (Moon)
    const afterIntro = nodes.slice(introIdx + 1);
    const paragraphs = findNodesByType(afterIntro, "paragraph");
    const allText = JSON.stringify(paragraphs);

    expect(allText).toContain("Leo");
    expect(allText).toContain("Scorpio");
    expect(allText).toContain("Gemini");

    // The triad lives in a bulletList directly after the thesis paragraph
    const bulletLists = findNodesByType(afterIntro, "bulletList");
    expect(bulletLists.length).toBeGreaterThanOrEqual(1);
    const bulletText = JSON.stringify(bulletLists[0]);
    expect(bulletText).toContain("rising");
    expect(bulletText).toContain("Sun in Scorpio");
    expect(bulletText).toContain("Moon in Gemini");

    // The retired disclaimer must not reappear in the intro
    expect(allText).not.toContain("is not who you are in totality");
  });

  // NATL-02: Core orientation
  it("NATL-02: includes core orientation with Asc, Asc ruler, Sun, Moon in order", async () => {
    const nodes = await natalTemplate(makeContext());

    const coreIdx = findHeadingIndex(nodes, "Your Core Orientation");
    expect(coreIdx).toBeGreaterThan(-1);

    // Find H3 headings after "Your Core Orientation"
    const afterCore = nodes.slice(coreIdx + 1);
    const h3Headings = afterCore.filter(
      (n: any) => n.type === "heading" && n.attrs?.level === 3
    ) as any[];

    // Expect at least 4 H3 subsections: Rising, Chart Ruler, Sun, Moon
    expect(h3Headings.length).toBeGreaterThanOrEqual(4);

    const h3Text = JSON.stringify(h3Headings);
    expect(h3Text).toContain("Rising");       // "Rising: Leo"
    expect(h3Text).toContain("Chart Ruler");  // "Sun as Chart Ruler" (Leo ruler = Sun)
    expect(h3Text).toContain("Sun in Scorpio");
    expect(h3Text).toContain("Moon in Gemini");

    // Each H3 should be followed by at least one paragraph
    for (let i = 0; i < afterCore.length - 1; i++) {
      const n = afterCore[i] as any;
      if (n.type === "heading" && n.attrs?.level === 3) {
        // Next non-heading node should be a paragraph (from resolver fallback)
        const nextParagraph = afterCore.slice(i + 1).find(
          (x: any) => x.type === "paragraph" || x.type === "heading"
        ) as any;
        // There must be SOME content (paragraph) before the next heading
        const nextPara = afterCore.slice(i + 1).find((x: any) => x.type === "paragraph");
        expect(nextPara).toBeDefined();
        break; // Checking the first H3 is sufficient for this invariant
      }
    }
  });

  // NATL-03: Chart-specific placement detail
  it("NATL-03: enriches the report with specific planet-sign-house placement sections", async () => {
    const nodes = await natalTemplate(makeContext());

    const placementIdx = findHeadingIndex(nodes, "Planetary Placements in Detail");
    expect(placementIdx).toBeGreaterThan(-1);

    const afterPlacements = nodes.slice(placementIdx + 1);
    const h3Text = JSON.stringify(afterPlacements.filter(
      (n: any) => n.type === "heading" && n.attrs?.level === 3
    ));

    expect(h3Text).toContain("Mercury in Libra");
    expect(h3Text).toContain("Venus in Sagittarius");
    expect(h3Text).toContain("Mars in Aries");
    expect(JSON.stringify(afterPlacements)).toContain("house of");
  });

  it("NATL-04: includes major aspects and chart pattern signals", async () => {
    const nodes = await natalTemplate(makeContext());

    const patternIdx = findHeadingIndex(nodes, "Major Aspects and Chart Patterns");
    expect(patternIdx).toBeGreaterThan(-1);

    const afterPatterns = nodes.slice(patternIdx + 1);
    const patternText = JSON.stringify(afterPatterns);
    expect(patternText).toContain("Chart Patterns");
    expect(patternText).toContain("Major Aspects");
    expect(patternText).toContain("Mars Sextile Jupiter");
    expect(patternText).toContain("orb of 1.40°");
  });

  // NATL-05: Supporting context
  it("NATL-05: includes house emphasis and dignities table", async () => {
    const nodes = await natalTemplate(makeContext());

    const supportingIdx = findHeadingIndex(nodes, "Supporting Context");
    expect(supportingIdx).toBeGreaterThan(-1);

    const afterSupporting = nodes.slice(supportingIdx + 1);

    // Find "House Emphasis" H3 heading
    const houseHeadingIdx = afterSupporting.findIndex(
      (n: any) => n.type === "heading" && JSON.stringify(n).includes("House Emphasis")
    );
    expect(houseHeadingIdx).toBeGreaterThan(-1);

    // There should be a paragraph after "House Emphasis"
    const afterHouseHeading = afterSupporting.slice(houseHeadingIdx + 1);
    const housePara = afterHouseHeading.find((n: any) => n.type === "paragraph");
    expect(housePara).toBeDefined();

    // Dignities table must be present in supporting context
    const tables = findNodesByType(afterSupporting, "table");
    expect(tables.length).toBeGreaterThanOrEqual(1);
  });

  // NATL-06: ACG near birthplace
  it("NATL-06: includes ACG section with LineCallout nodes for nearby lines", async () => {
    const nodes = await natalTemplate(makeContext());

    const acgIdx = findHeadingIndex(nodes, "Astrocartography Near");
    expect(acgIdx).toBeGreaterThan(-1);

    const afterAcg = nodes.slice(acgIdx + 1);

    // mapBlock must be present
    const mapBlocks = findNodesByType(afterAcg, "mapBlock");
    expect(mapBlocks.length).toBeGreaterThanOrEqual(1);

    // At least one lineCallout should appear (nearLine1 and nearLine2 are near Vienna)
    const lineCallouts = findNodesByType(afterAcg, "lineCallout");
    expect(lineCallouts.length).toBeGreaterThanOrEqual(1);
  });

  // NATL-07: Global highlights
  it("NATL-07: includes global highlights with curated lines", async () => {
    const nodes = await natalTemplate(makeContext());

    const globalIdx = findHeadingIndex(nodes, "Global Highlights");
    expect(globalIdx).toBeGreaterThan(-1);

    const afterGlobal = nodes.slice(globalIdx + 1);

    // farLine (Jupiter AC near Tokyo) is not near Vienna — should appear as global highlight
    const lineCallouts = findNodesByType(afterGlobal, "lineCallout");
    expect(lineCallouts.length).toBeGreaterThanOrEqual(1);
  });

  // NATL-08: Living This Chart — agency-claim closing + carry-forward list
  it("NATL-08: closes with 'Living This Chart' agency-claim and carry-forward list", async () => {
    const nodes = await natalTemplate(makeContext());

    const synthesisIdx = findHeadingIndex(nodes, "Living This Chart");
    expect(synthesisIdx).toBeGreaterThan(-1);

    // Synthesis should reference Asc sign and chart ruler
    const afterSynthesis = nodes.slice(synthesisIdx + 1);
    const paragraphs = findNodesByType(afterSynthesis, "paragraph");
    expect(paragraphs.length).toBeGreaterThanOrEqual(3);

    const synthText = JSON.stringify(paragraphs);
    // Leo rising → ruler is Sun; text should mention Leo and Sun
    expect(synthText).toContain("Leo");
    expect(synthText).toContain("Sun"); // chart ruler reference
    expect(synthText).toContain("Agency is real here");
    expect(synthText).toContain("Carry forward, especially:");

    // Carry-forward bullet list directly follows the closing prose
    const bulletLists = findNodesByType(afterSynthesis, "bulletList");
    expect(bulletLists.length).toBeGreaterThanOrEqual(1);

    // The retired meta-statement must not reappear in the closing
    expect(synthText).not.toContain("starting points for understanding");
  });

  // Determinism
  it("produces identical output for identical inputs", async () => {
    const ctx = makeContext();
    const run1 = await natalTemplate(ctx);
    const run2 = await natalTemplate(ctx);
    expect(JSON.stringify(run1)).toBe(JSON.stringify(run2));
  });

  // Graceful fallback for missing birth coordinates
  it("handles missing birthLat/birthLng gracefully", async () => {
    const ctx = makeContext({ birthLat: null, birthLng: null });
    const nodes = await natalTemplate(ctx);

    // Should not throw, should still produce nodes
    expect(nodes.length).toBeGreaterThan(0);

    // ACG section should still be present (with fallback message)
    const acgIdx = findHeadingIndex(nodes, "Astrocartography Near");
    expect(acgIdx).toBeGreaterThan(-1);

    // MapBlock should still be present (without a birth-center)
    const mapBlocks = findNodesByType(nodes, "mapBlock");
    expect(mapBlocks.length).toBeGreaterThanOrEqual(1);
  });

  // Fetch mock verification
  it("calls fetch for city lookups during ACG sections", async () => {
    const ctx = makeContext();
    await natalTemplate(ctx);

    // fetch should have been called for near-birthplace lines and global lines
    expect(vi.mocked(fetch).mock.calls.length).toBeGreaterThan(0);
    const urls = vi.mocked(fetch).mock.calls.map(call => call[0] as string);
    expect(urls.every(url => url.includes("/api/cities/near-line"))).toBe(true);
  });

  // Section ordering
  it("outputs sections in the correct order: Title → ChartBlock → About → Birth Chart → At a Glance → Core → Placements → Aspects → Supporting → ACG → Global → Living This Chart", async () => {
    const nodes = await natalTemplate(makeContext());

    const h1Idx = nodes.findIndex(
      (n: any) => n.type === "heading" && n.attrs?.level === 1
    );
    const aboutIdx = findHeadingIndex(nodes, "About This Report");
    const birthChartIdx = findHeadingIndex(nodes, "Birth Chart");
    const firstLookIdx = findHeadingIndex(nodes, "at a Glance");
    const coreIdx = findHeadingIndex(nodes, "Your Core Orientation");
    const placementsIdx = findHeadingIndex(nodes, "Planetary Placements in Detail");
    const aspectsIdx = findHeadingIndex(nodes, "Major Aspects and Chart Patterns");
    const supportingIdx = findHeadingIndex(nodes, "Supporting Context");
    const acgIdx = findHeadingIndex(nodes, "Astrocartography Near");
    const globalIdx = findHeadingIndex(nodes, "Global Highlights");
    const synthesisIdx = findHeadingIndex(nodes, "Living This Chart");

    expect(h1Idx).toBeGreaterThan(-1);
    expect(aboutIdx).toBeGreaterThan(h1Idx);
    expect(birthChartIdx).toBeGreaterThan(aboutIdx);
    expect(firstLookIdx).toBeGreaterThan(birthChartIdx);
    expect(coreIdx).toBeGreaterThan(firstLookIdx);
    expect(placementsIdx).toBeGreaterThan(coreIdx);
    expect(aspectsIdx).toBeGreaterThan(placementsIdx);
    expect(supportingIdx).toBeGreaterThan(aspectsIdx);
    expect(acgIdx).toBeGreaterThan(supportingIdx);
    expect(globalIdx).toBeGreaterThan(acgIdx);
    expect(synthesisIdx).toBeGreaterThan(globalIdx);
  });

});
