import { describe, it, expect } from "vitest";
import {
  buildHeading,
  buildParagraph,
  buildChartBlockNode,
  buildMapBlockNode,
  buildLineCalloutNode,
  buildCityCalloutNode,
  buildPlanetTable,
  buildDignitiesTable,
  getAscendantRuler,
  TRADITIONAL_RULERS,
} from "../../lib/generator/assembler";

describe("assembler", () => {
  // ── buildHeading ──────────────────────────────────────────────────────────
  describe("buildHeading", () => {
    it("returns a heading node with correct level and text", () => {
      const node = buildHeading(2, "Ascendant") as Record<string, unknown>;
      expect(node.type).toBe("heading");
      expect((node.attrs as Record<string, unknown>).level).toBe(2);
      expect(node.content).toEqual([{ type: "text", text: "Ascendant" }]);
    });

    it("returns level 1 heading", () => {
      const node = buildHeading(1, "Natal Report") as Record<string, unknown>;
      expect((node.attrs as Record<string, unknown>).level).toBe(1);
    });
  });

  // ── buildParagraph ────────────────────────────────────────────────────────
  describe("buildParagraph", () => {
    it("returns a paragraph node with correct text", () => {
      const node = buildParagraph("Some text") as Record<string, unknown>;
      expect(node.type).toBe("paragraph");
      expect(node.content).toEqual([{ type: "text", text: "Some text" }]);
    });

    it("handles empty string", () => {
      const node = buildParagraph("") as Record<string, unknown>;
      expect(node.type).toBe("paragraph");
      expect(node.content).toEqual([{ type: "text", text: "" }]);
    });
  });

  // ── buildChartBlockNode ───────────────────────────────────────────────────
  describe("buildChartBlockNode", () => {
    it("returns a chartBlock node with correct attrs", () => {
      const node = buildChartBlockNode({ personId: "abc", chartLabel: "Jane" }) as Record<string, unknown>;
      expect(node.type).toBe("chartBlock");
      const attrs = node.attrs as Record<string, unknown>;
      expect(attrs.personId).toBe("abc");
      expect(attrs.chartLabel).toBe("Jane");
      expect(attrs.chartContextId).toBeNull();
      expect(attrs.chartBirthUTC).toBeNull();
      expect(attrs.chartLat).toBeNull();
      expect(attrs.chartLng).toBeNull();
      expect(attrs.caption).toBe("");
    });

    it("sets optional fields when provided", () => {
      const node = buildChartBlockNode({
        personId: "xyz",
        chartContextId: "ctx1",
        chartBirthUTC: "2000-01-01T00:00:00Z",
        chartLat: 40.7,
        chartLng: -74.0,
        chartLabel: "Bob",
        caption: "Birth chart",
      }) as Record<string, unknown>;
      const attrs = node.attrs as Record<string, unknown>;
      expect(attrs.chartContextId).toBe("ctx1");
      expect(attrs.chartBirthUTC).toBe("2000-01-01T00:00:00Z");
      expect(attrs.chartLat).toBe(40.7);
      expect(attrs.chartLng).toBe(-74.0);
      expect(attrs.caption).toBe("Birth chart");
    });
  });

  // ── buildMapBlockNode ─────────────────────────────────────────────────────
  describe("buildMapBlockNode", () => {
    it("returns a mapBlock node with correct attrs and default mapState", () => {
      const node = buildMapBlockNode({ personId: "abc", variant: "world", chartLabel: "Jane" }) as Record<string, unknown>;
      expect(node.type).toBe("mapBlock");
      const attrs = node.attrs as Record<string, unknown>;
      expect(attrs.personId).toBe("abc");
      expect(attrs.variant).toBe("world");
      expect(attrs.chartLabel).toBe("Jane");
      expect(attrs.chartContextId).toBeNull();
      expect(attrs.caption).toBe("");

      const mapState = attrs.mapState as Record<string, unknown>;
      expect(mapState).toBeDefined();
      expect(mapState.viewport).toBeDefined();
      expect(mapState.lines).toEqual([]);
      expect(mapState.style).toBeDefined();
      expect(mapState.staticImage).toBeNull();
    });

    it("defaults variant to world", () => {
      const node = buildMapBlockNode({ personId: "abc" }) as Record<string, unknown>;
      const attrs = node.attrs as Record<string, unknown>;
      expect(attrs.variant).toBe("world");
      const mapState = attrs.mapState as Record<string, unknown>;
      expect((mapState as Record<string, unknown>).variant).toBe("world");
    });

    it("mapState viewport has expected shape", () => {
      const node = buildMapBlockNode({ personId: "abc" }) as Record<string, unknown>;
      const attrs = node.attrs as Record<string, unknown>;
      const mapState = attrs.mapState as Record<string, unknown>;
      const viewport = mapState.viewport as Record<string, unknown>;
      expect(viewport.center).toEqual([0, 20]);
      expect(viewport.zoom).toBe(1.5);
      expect(viewport.bearing).toBe(0);
      expect(viewport.pitch).toBe(0);
    });
  });

  // ── buildLineCalloutNode ──────────────────────────────────────────────────
  describe("buildLineCalloutNode", () => {
    it("returns a lineCallout node with provided content", () => {
      const content = [{ type: "paragraph", content: [{ type: "text", text: "Hello" }] }];
      const node = buildLineCalloutNode({
        planet: "sun",
        lineType: "AC",
        cities: "Rome",
        content,
      }) as Record<string, unknown>;
      expect(node.type).toBe("lineCallout");
      const attrs = node.attrs as Record<string, unknown>;
      expect(attrs.planet).toBe("sun");
      expect(attrs.lineType).toBe("AC");
      expect(attrs.cities).toBe("Rome");
      expect(node.content).toEqual(content);
    });

    it("inserts a default paragraph when content is empty array", () => {
      const node = buildLineCalloutNode({
        planet: "moon",
        lineType: "DC",
        cities: "Paris",
        content: [],
      }) as Record<string, unknown>;
      const content = node.content as unknown[];
      expect(content.length).toBeGreaterThan(0);
    });

    it("inserts a default paragraph when content is undefined", () => {
      const node = buildLineCalloutNode({
        planet: "mars",
        lineType: "MC",
        cities: "Berlin",
      }) as Record<string, unknown>;
      const content = node.content as unknown[];
      expect(content.length).toBeGreaterThan(0);
    });

    it("defaults collapsed to false", () => {
      const node = buildLineCalloutNode({ planet: "venus", lineType: "IC", cities: "Oslo" }) as Record<string, unknown>;
      const attrs = node.attrs as Record<string, unknown>;
      expect(attrs.collapsed).toBe(false);
    });
  });

  // ── buildCityCalloutNode ──────────────────────────────────────────────────
  describe("buildCityCalloutNode", () => {
    it("returns a cityCallout node", () => {
      const node = buildCityCalloutNode({
        cities: [{ name: "Rome", lat: 41.9, lng: 12.5 }],
        lineLabel: "Sun AC",
        lineType: "AC",
      }) as Record<string, unknown>;
      expect(node.type).toBe("cityCallout");
      const attrs = node.attrs as Record<string, unknown>;
      expect(attrs.lineLabel).toBe("Sun AC");
      expect(attrs.lineType).toBe("AC");
      expect(Array.isArray(attrs.cities)).toBe(true);
    });
  });

  // ── getAscendantRuler ─────────────────────────────────────────────────────
  describe("getAscendantRuler", () => {
    it("returns mars for scorpio (traditional rulership)", () => {
      expect(getAscendantRuler("scorpio")).toBe("mars");
    });

    it("returns saturn for aquarius (traditional, not uranus)", () => {
      expect(getAscendantRuler("aquarius")).toBe("saturn");
    });

    it("returns sun for leo", () => {
      expect(getAscendantRuler("leo")).toBe("sun");
    });

    it("returns moon for cancer", () => {
      expect(getAscendantRuler("cancer")).toBe("moon");
    });

    it("is case insensitive", () => {
      expect(getAscendantRuler("Scorpio")).toBe("mars");
      expect(getAscendantRuler("LEO")).toBe("sun");
    });

    it("defaults to sun for unknown sign", () => {
      expect(getAscendantRuler("unknown")).toBe("sun");
    });
  });

  // ── TRADITIONAL_RULERS ────────────────────────────────────────────────────
  describe("TRADITIONAL_RULERS", () => {
    it("has all expected keys", () => {
      const keys = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn"];
      for (const key of keys) {
        expect(TRADITIONAL_RULERS).toHaveProperty(key);
      }
    });

    it("does not include uranus, neptune, pluto as keys", () => {
      expect(TRADITIONAL_RULERS).not.toHaveProperty("uranus");
      expect(TRADITIONAL_RULERS).not.toHaveProperty("neptune");
      expect(TRADITIONAL_RULERS).not.toHaveProperty("pluto");
    });
  });

  // ── buildPlanetTable ──────────────────────────────────────────────────────
  describe("buildPlanetTable", () => {
    const mockChartData = {
      positions: [
        { name: "sun", longitude: 95.0, speed: 1.0, retrograde: false },
        { name: "moon", longitude: 220.5, speed: 12.0, retrograde: false },
      ],
      houses: { cusps: [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330], asc: 15.0, mc: 285.0 },
    };

    it("returns a table node", () => {
      const node = buildPlanetTable(mockChartData) as Record<string, unknown>;
      expect(node.type).toBe("table");
      expect(Array.isArray(node.content)).toBe(true);
    });

    it("returns fallback paragraph when chartData is malformed", () => {
      const node = buildPlanetTable(null) as Record<string, unknown>;
      expect(node.type).toBe("paragraph");
    });

    it("returns fallback paragraph when chartData has no positions", () => {
      const node = buildPlanetTable({ houses: { asc: 0 } }) as Record<string, unknown>;
      expect(node.type).toBe("paragraph");
    });
  });

  // ── buildDignitiesTable ───────────────────────────────────────────────────
  describe("buildDignitiesTable", () => {
    const mockChartData = {
      positions: [
        { name: "sun", longitude: 30.0, speed: 1.0, retrograde: false },
        { name: "moon", longitude: 60.5, speed: 12.0, retrograde: false },
        { name: "mercury", longitude: 25.0, speed: 1.2, retrograde: false },
        { name: "venus", longitude: 200.0, speed: 1.1, retrograde: false },
        { name: "mars", longitude: 160.0, speed: 0.5, retrograde: false },
        { name: "jupiter", longitude: 280.0, speed: 0.1, retrograde: false },
        { name: "saturn", longitude: 350.0, speed: 0.05, retrograde: false },
      ],
      houses: { cusps: [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330], asc: 15.0, mc: 285.0 },
    };

    it("returns a table node", () => {
      const node = buildDignitiesTable(mockChartData) as Record<string, unknown>;
      expect(node.type).toBe("table");
      expect(Array.isArray(node.content)).toBe(true);
    });

    it("returns fallback paragraph when chartData is malformed", () => {
      const node = buildDignitiesTable(null) as Record<string, unknown>;
      expect(node.type).toBe("paragraph");
    });
  });
});
