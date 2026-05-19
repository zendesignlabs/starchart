import { describe, it, expect } from "vitest";
import {
  buildParanTable,
  generateParanNarrative,
  PLANET_MEANING,
  PARAN_COMBO_MEANING,
} from "@/lib/generator/paran-helpers";
import type { ParanHitInfo } from "@/lib/generator/paran-helpers";

// ─── Fixtures ─────────────────────────────────────────────────────────────────

function makeHit(overrides: Partial<ParanHitInfo> = {}): ParanHitInfo {
  return {
    chartPoint1: "Sun",
    paranType1: "Rise",
    chartPoint2: "Venus",
    paranType2: "Culminate",
    latitude: 38.2,
    longitude: null,
    orb: 0.42,
    isExact: false,
    ...overrides,
  };
}

// ─── buildParanTable ───────────────────────────────────────────────────────────

describe("buildParanTable", () => {
  it("returns a table node with only the header row when given an empty array", () => {
    const table = buildParanTable([]);
    expect(table.type).toBe("table");
    expect(table.content).toHaveLength(1);
    const headerRow = table.content[0];
    expect(headerRow.type).toBe("tableRow");
    expect(headerRow.content).toHaveLength(6);
    // Check column labels
    const labels = headerRow.content.map(
      (cell: { content: Array<{ content: Array<{ text: string }> }> }) =>
        cell.content[0].content[0].text
    );
    expect(labels).toEqual(["Body 1", "Contact", "Body 2", "Contact", "Orb", "Latitude"]);
  });

  it("sorts hits by orb ascending (tightest first)", () => {
    const hits = [
      makeHit({ orb: 1.5, chartPoint1: "Mars" }),
      makeHit({ orb: 0.1, chartPoint1: "Jupiter" }),
      makeHit({ orb: 0.8, chartPoint1: "Saturn" }),
    ];
    const table = buildParanTable(hits);
    // rows after header: index 1, 2, 3
    const firstDataRow = table.content[1];
    const getCellText = (cell: { content: Array<{ content: Array<{ text: string }> }> }) =>
      cell.content[0].content[0].text;
    const body1 = getCellText(firstDataRow.content[0]);
    expect(body1).toContain("Jupiter");
  });

  it("produces correct row content for a known hit", () => {
    const hit = makeHit({
      chartPoint1: "Sun",
      paranType1: "Rise",
      chartPoint2: "Venus",
      paranType2: "Culminate",
      latitude: 38.2,
      orb: 0.42,
    });
    const table = buildParanTable([hit]);
    expect(table.content).toHaveLength(2); // header + 1 row
    const row = table.content[1];
    const getCellText = (cell: { content: Array<{ content: Array<{ text: string }> }> }) =>
      cell.content[0].content[0].text;
    expect(getCellText(row.content[0])).toBe("☉ Sun");
    expect(getCellText(row.content[1])).toBe("Rising");
    expect(getCellText(row.content[2])).toBe("♀ Venus");
    expect(getCellText(row.content[3])).toBe("Culminating");
    expect(getCellText(row.content[4])).toBe("0.42°");
    expect(getCellText(row.content[5])).toBe("38.2°N");
  });

  it("shows S suffix for negative latitude", () => {
    const hit = makeHit({ latitude: -51.7 });
    const table = buildParanTable([hit]);
    const row = table.content[1];
    const getCellText = (cell: { content: Array<{ content: Array<{ text: string }> }> }) =>
      cell.content[0].content[0].text;
    expect(getCellText(row.content[5])).toBe("51.7°S");
  });

  it("uses tableHeader type for header cells", () => {
    const table = buildParanTable([]);
    const headerRow = table.content[0];
    headerRow.content.forEach((cell: { type: string }) => {
      expect(cell.type).toBe("tableHeader");
    });
  });

  it("uses tableCell type for data cells", () => {
    const table = buildParanTable([makeHit()]);
    const dataRow = table.content[1];
    dataRow.content.forEach((cell: { type: string }) => {
      expect(cell.type).toBe("tableCell");
    });
  });
});

// ─── generateParanNarrative ────────────────────────────────────────────────────

describe("generateParanNarrative", () => {
  it("produces a non-empty string for a valid hit", () => {
    const result = generateParanNarrative(makeHit());
    expect(typeof result).toBe("string");
    expect(result.length).toBeGreaterThan(0);
  });

  it("includes latitude direction N for positive latitude", () => {
    const result = generateParanNarrative(makeHit({ latitude: 38.2 }));
    expect(result).toContain("N");
    expect(result).toContain("38.2");
  });

  it("includes latitude direction S for negative latitude", () => {
    const result = generateParanNarrative(makeHit({ latitude: -51.7 }));
    expect(result).toContain("S");
    expect(result).toContain("51.7");
  });

  it("includes orb value in narrative", () => {
    const result = generateParanNarrative(makeHit({ orb: 0.42 }));
    expect(result).toContain("0.42");
  });

  it("includes both body names", () => {
    const result = generateParanNarrative(
      makeHit({ chartPoint1: "Sun", chartPoint2: "Venus" })
    );
    expect(result).toContain("Sun");
    expect(result).toContain("Venus");
  });

  it("includes both contact display names", () => {
    const result = generateParanNarrative(
      makeHit({ paranType1: "Rise", paranType2: "Culminate" })
    );
    expect(result).toContain("Rising");
    expect(result).toContain("Culminating");
  });

  it("produces distinct non-empty text for all 10 unique angle combinations", () => {
    const anglesSet = [
      ["Rise", "Rise"],
      ["Rise", "Culminate"],
      ["Rise", "Set"],
      ["Rise", "AntiCulm"],
      ["Culminate", "Culminate"],
      ["Culminate", "Set"],
      ["Culminate", "AntiCulm"],
      ["Set", "Set"],
      ["Set", "AntiCulm"],
      ["AntiCulm", "AntiCulm"],
    ] as [string, string][];

    const results = anglesSet.map(([t1, t2]) =>
      generateParanNarrative(makeHit({ paranType1: t1, paranType2: t2 }))
    );

    // All non-empty
    results.forEach((r) => expect(r.length).toBeGreaterThan(0));

    // All distinct
    const unique = new Set(results);
    expect(unique.size).toBe(10);
  });

  it("uses fallback text for unknown planet", () => {
    const result = generateParanNarrative(
      makeHit({ chartPoint1: "Sedna", chartPoint2: "Eris" })
    );
    expect(result).toContain("celestial energy");
  });
});

// ─── PLANET_MEANING dictionary ─────────────────────────────────────────────────

describe("PLANET_MEANING", () => {
  const classicalPlanets = [
    "sun", "moon", "mercury", "venus", "mars",
    "jupiter", "saturn", "uranus", "neptune", "pluto",
  ];

  it("has entries for all 10 classical planets (lowercase keys)", () => {
    classicalPlanets.forEach((planet) => {
      expect(PLANET_MEANING).toHaveProperty(planet);
      expect(typeof PLANET_MEANING[planet]).toBe("string");
      expect(PLANET_MEANING[planet].length).toBeGreaterThan(0);
    });
  });
});

// ─── PARAN_COMBO_MEANING dictionary ───────────────────────────────────────────

describe("PARAN_COMBO_MEANING", () => {
  it("has 10 entries", () => {
    expect(Object.keys(PARAN_COMBO_MEANING)).toHaveLength(10);
  });

  it("has the expected combo keys", () => {
    const expectedKeys = [
      "AntiCulm/AntiCulm",
      "AntiCulm/Culminate",
      "AntiCulm/Rise",
      "AntiCulm/Set",
      "Culminate/Culminate",
      "Culminate/Rise",
      "Culminate/Set",
      "Rise/Rise",
      "Rise/Set",
      "Set/Set",
    ];
    expectedKeys.forEach((key) => {
      expect(PARAN_COMBO_MEANING).toHaveProperty(key);
    });
  });
});
