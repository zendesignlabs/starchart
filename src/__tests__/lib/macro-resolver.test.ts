import { describe, it, expect } from "vitest";
import {
  resolveMacroContent,
  normalizeTriggerKey,
  expandNodes,
} from "@/lib/generator/resolver";
import type { MacroRecord } from "@/lib/generator/types";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeParagraph(text: string): unknown {
  return { type: "paragraph", content: [{ type: "text", text }] };
}

function makeMacroContent(...texts: string[]): { type: string; content: unknown[] } {
  return { type: "doc", content: texts.map(makeParagraph) };
}

function makeMacro(
  overrides: Partial<MacroRecord> & { id?: string }
): MacroRecord {
  return {
    id: overrides.id ?? "macro-1",
    title: overrides.title ?? "Test Macro",
    triggerKey: overrides.triggerKey ?? "",
    contentJson: overrides.contentJson ?? makeMacroContent("default text"),
    tags: overrides.tags ?? {},
  };
}

// ─── normalizeTriggerKey ───────────────────────────────────────────────────────

describe("normalizeTriggerKey", () => {
  it("lowercases and replaces hyphens with underscores", () => {
    expect(normalizeTriggerKey("sun-ac")).toBe("sun_ac");
  });

  it("lowercases and replaces spaces with underscores", () => {
    expect(normalizeTriggerKey("Sun AC")).toBe("sun_ac");
  });

  it("leaves already-normalized keys unchanged", () => {
    expect(normalizeTriggerKey("sun_ac")).toBe("sun_ac");
  });

  it("handles mixed separators", () => {
    expect(normalizeTriggerKey("Moon-MC")).toBe("moon_mc");
  });

  it("handles multi-word keys with spaces", () => {
    expect(normalizeTriggerKey("venus dc")).toBe("venus_dc");
  });
});

// ─── expandNodes ──────────────────────────────────────────────────────────────

describe("expandNodes", () => {
  it("passes through non-macroBlock nodes unchanged", () => {
    const nodes = [makeParagraph("hello"), makeParagraph("world")];
    expect(expandNodes(nodes)).toEqual(nodes);
  });

  it("unwraps macroBlock with contentSnapshot", () => {
    const inner = [makeParagraph("inner content")];
    const macroBlock = {
      type: "macroBlock",
      attrs: {
        title: "My Macro",
        contentSnapshot: { content: inner },
      },
    };
    expect(expandNodes([macroBlock])).toEqual(inner);
  });

  it("falls back to title paragraph when contentSnapshot is empty", () => {
    const macroBlock = {
      type: "macroBlock",
      attrs: {
        title: "My Macro",
        contentSnapshot: { content: [] },
      },
    };
    const result = expandNodes([macroBlock]);
    expect(result).toHaveLength(1);
    const p = result[0] as { type: string; content: { type: string; text: string }[] };
    expect(p.type).toBe("paragraph");
    expect(p.content[0].text).toBe("My Macro");
  });

  it("falls back to title paragraph when contentSnapshot is null", () => {
    const macroBlock = {
      type: "macroBlock",
      attrs: { title: "Fallback Title", contentSnapshot: null },
    };
    const result = expandNodes([macroBlock]) as { type: string; content: { type: string; text: string }[] }[];
    expect(result[0].content[0].text).toBe("Fallback Title");
  });

  it("recursively expands nested macroBlock nodes", () => {
    const inner = [makeParagraph("deep content")];
    const outer = {
      type: "macroBlock",
      attrs: {
        title: "Outer",
        contentSnapshot: {
          content: [
            {
              type: "macroBlock",
              attrs: { title: "Inner", contentSnapshot: { content: inner } },
            },
          ],
        },
      },
    };
    expect(expandNodes([outer])).toEqual(inner);
  });
});

// ─── resolveMacroContent ──────────────────────────────────────────────────────

describe("resolveMacroContent", () => {
  describe("Tier 1: exact match", () => {
    it("returns content from macro with matching triggerKey (underscore format)", () => {
      const macro = makeMacro({
        triggerKey: "sun_ac",
        contentJson: makeMacroContent("Sun on the AC"),
      });
      const result = resolveMacroContent("sun", "ac", [macro]);
      expect(result.source).toBe("exact");
      expect(result.content).toHaveLength(1);
      const p = result.content[0] as { type: string; content: { text: string }[] };
      expect(p.content[0].text).toBe("Sun on the AC");
    });

    it("matches triggerKey with hyphens (hyphen normalization)", () => {
      const macro = makeMacro({
        triggerKey: "sun-ac",
        contentJson: makeMacroContent("Sun AC hyphen"),
      });
      const result = resolveMacroContent("sun", "ac", [macro]);
      expect(result.source).toBe("exact");
    });

    it("matches triggerKey with spaces (space normalization)", () => {
      const macro = makeMacro({
        triggerKey: "Sun AC",
        contentJson: makeMacroContent("Sun AC space"),
      });
      const result = resolveMacroContent("sun", "ac", [macro]);
      expect(result.source).toBe("exact");
    });

    it("sets planet and angle on result", () => {
      const macro = makeMacro({ triggerKey: "moon_mc" });
      const result = resolveMacroContent("moon", "mc", [macro]);
      expect(result.planet).toBe("moon");
      expect(result.angle).toBe("mc");
    });

    it("matches planet + sign tags when triggerKey is not exact", () => {
      const macro = makeMacro({
        triggerKey: "solar scorpio interpretation",
        contentJson: makeMacroContent("Sun in Scorpio tagged content"),
        tags: { planet: "sun", sign: "scorpio" },
      });
      const result = resolveMacroContent("sun", "scorpio", [macro]);
      expect(result.source).toBe("exact");
      expect(JSON.stringify(result.content)).toContain("Sun in Scorpio tagged content");
    });

    it("matches planet + house tags for house_N lookup keys", () => {
      const macro = makeMacro({
        triggerKey: "solar first house interpretation",
        contentJson: makeMacroContent("Sun in first house tagged content"),
        tags: { planet: "sun", house: "1" },
      });
      const result = resolveMacroContent("sun", "house_1", [macro]);
      expect(result.source).toBe("exact");
      expect(JSON.stringify(result.content)).toContain("Sun in first house tagged content");
    });
  });

  describe("Tier 2: composition (planet + angle)", () => {
    it("concatenates planet-only and angle-only macro content", () => {
      const planetMacro = makeMacro({
        id: "p1",
        triggerKey: "sun",
        contentJson: makeMacroContent("Sun essence"),
        tags: { planet: "sun" },
      });
      const angleMacro = makeMacro({
        id: "a1",
        triggerKey: "ac",
        contentJson: makeMacroContent("AC meaning"),
        tags: { angle: "AC" },
      });
      const result = resolveMacroContent("sun", "ac", [planetMacro, angleMacro]);
      expect(result.source).toBe("composed");
      expect(result.content).toHaveLength(2);
    });

    it("angle tag comparison is case-insensitive", () => {
      const planetMacro = makeMacro({
        id: "p2",
        triggerKey: "venus",
        contentJson: makeMacroContent("Venus essence"),
        tags: { planet: "venus" },
      });
      const angleMacro = makeMacro({
        id: "a2",
        triggerKey: "mc-angle",
        contentJson: makeMacroContent("MC meaning"),
        tags: { angle: "mc" }, // lowercase in tags
      });
      const result = resolveMacroContent("venus", "MC", [planetMacro, angleMacro]);
      expect(result.source).toBe("composed");
    });
  });

  describe("Tier 3: planet-only fallback", () => {
    it("returns planet-only content when only planet macro exists", () => {
      const planetMacro = makeMacro({
        id: "p3",
        triggerKey: "sun",
        contentJson: makeMacroContent("Sun only content"),
        tags: { planet: "sun" },
      });
      const result = resolveMacroContent("sun", "ac", [planetMacro]);
      expect(result.source).toBe("planet-only");
      const p = result.content[0] as { type: string; content: { text: string }[] };
      expect(p.content[0].text).toBe("Sun only content");
    });

    it("returns angle-only content when only angle macro exists", () => {
      const angleMacro = makeMacro({
        id: "a3",
        triggerKey: "ac",
        contentJson: makeMacroContent("AC only content"),
        tags: { angle: "AC" },
      });
      const result = resolveMacroContent("sun", "ac", [angleMacro]);
      expect(result.source).toBe("angle-only");
      const p = result.content[0] as { type: string; content: { text: string }[] };
      expect(p.content[0].text).toBe("AC only content");
    });
  });

  describe("Tier 4: fallback prose", () => {
    it("returns non-empty fallback prose when no macros match", () => {
      const result = resolveMacroContent("sun", "ac", []);
      expect(result.source).toBe("fallback");
      expect(result.content.length).toBeGreaterThan(0);
    });

    it("returns non-empty fallback for venus/mc", () => {
      const result = resolveMacroContent("venus", "mc", []);
      expect(result.source).toBe("fallback");
      expect(result.content.length).toBeGreaterThan(0);
    });

    it("sun_ac and venus_mc fallback prose are different", () => {
      const sunAc = resolveMacroContent("sun", "ac", []);
      const venusMc = resolveMacroContent("venus", "mc", []);
      const sunText = JSON.stringify(sunAc.content);
      const venusText = JSON.stringify(venusMc.content);
      expect(sunText).not.toBe(venusText);
    });

    it("returns fallback for uncommon planet like uranus", () => {
      const result = resolveMacroContent("uranus", "dc", []);
      expect(result.source).toBe("fallback");
      expect(result.content.length).toBeGreaterThan(0);
    });

    it("returns fallback for pluto", () => {
      const result = resolveMacroContent("pluto", "ic", []);
      expect(result.source).toBe("fallback");
      expect(result.content.length).toBeGreaterThan(0);
    });

    it("returns readable fallback for house lookup keys", () => {
      const result = resolveMacroContent("sun", "house_11", []);
      expect(result.source).toBe("fallback");
      expect(JSON.stringify(result.content)).toContain("Sun in the 11 house");
      expect(JSON.stringify(result.content)).not.toContain("at the House 11");
    });
  });

  describe("invariants", () => {
    it("never returns empty content array for any planet-angle combination", () => {
      const combinations = [
        ["sun", "ac"], ["moon", "mc"], ["mercury", "dc"], ["venus", "ic"],
        ["mars", "ac"], ["jupiter", "mc"], ["saturn", "dc"],
        ["uranus", "ac"], ["neptune", "mc"], ["pluto", "dc"],
        ["chiron", "ic"], ["north_node", "ac"],
      ];
      for (const [planet, angle] of combinations) {
        const result = resolveMacroContent(planet, angle, []);
        expect(result.content.length).toBeGreaterThan(0);
      }
    });

    it("result content nodes are all paragraph-type", () => {
      const result = resolveMacroContent("sun", "ac", []);
      for (const node of result.content) {
        const n = node as { type: string };
        expect(n.type).toBe("paragraph");
      }
    });
  });
});
