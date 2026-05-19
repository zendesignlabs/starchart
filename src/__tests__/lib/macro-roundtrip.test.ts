import { describe, it, expect } from "vitest";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";

describe("Macro ProseMirror serialize/deserialize roundtrip (MAC-07)", () => {
  async function loadAllMacros() {
    const [
      { TransitsBlock },
      { AspectsBlock },
      { LunationBlock },
      { TransitsToBlock },
    ] = await Promise.all([
      import("@/components/editor/extensions/macros/TransitsBlock"),
      import("@/components/editor/extensions/macros/AspectsBlock"),
      import("@/components/editor/extensions/macros/LunationBlock"),
      import("@/components/editor/extensions/macros/TransitsToBlock"),
    ]);
    return [TransitsBlock, AspectsBlock, LunationBlock, TransitsToBlock];
  }

  it("transitsBlock attrs preserved through getJSON()/setContent", async () => {
    const macros = await loadAllMacros();
    const editor = new Editor({ extensions: [StarterKit, ...macros] });
    const original = {
      type: "transitsBlock",
      attrs: {
        momentUTC: "2026-04-29T12:00:00Z",
        timezone: "America/New_York",
        location: { lat: 40.7, lng: -74.0, name: "NYC" },
        svg: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><circle cx="300" cy="300" r="280" fill="none" stroke="#111" stroke-width="2"/></svg>',
      },
    };
    editor.commands.setContent({ type: "doc", content: [original] });
    const json = editor.getJSON();
    const node = json.content?.find((n) => n.type === "transitsBlock");
    expect(node).toBeDefined();
    expect(node!.attrs).toEqual(original.attrs);
    // Round trip
    const editor2 = new Editor({ extensions: [StarterKit, ...macros] });
    editor2.commands.setContent(json);
    const json2 = editor2.getJSON();
    expect(
      json2.content?.find((n) => n.type === "transitsBlock")?.attrs
    ).toEqual(original.attrs);
    editor.destroy();
    editor2.destroy();
  });

  it("aspectsBlock attrs preserved through getJSON()/setContent", async () => {
    const macros = await loadAllMacros();
    const editor = new Editor({ extensions: [StarterKit, ...macros] });
    const original = {
      type: "aspectsBlock",
      attrs: {
        momentUTC: "2026-04-29T12:00:00Z",
        timezone: "America/New_York",
        location: null,
        data: {
          aspects: [
            {
              planetA: "sun",
              planetB: "saturn",
              type: "square",
              orb: 0.5,
              applying: true,
            },
          ],
        },
        displayConfig: {
          orb: 1.0,
          aspectTypes: [
            "conjunction",
            "opposition",
            "square",
            "trine",
            "sextile",
          ],
          showMinors: false,
        },
      },
    };
    editor.commands.setContent({ type: "doc", content: [original] });
    const json = editor.getJSON();
    expect(
      json.content?.find((n) => n.type === "aspectsBlock")?.attrs
    ).toEqual(original.attrs);
    editor.destroy();
  });

  it("lunationBlock attrs preserved through getJSON()/setContent", async () => {
    const macros = await loadAllMacros();
    const editor = new Editor({ extensions: [StarterKit, ...macros] });
    const original = {
      type: "lunationBlock",
      attrs: {
        momentUTC: "2026-04-29T12:00:00Z",
        timezone: "America/New_York",
        location: null,
        data: {
          previousNew: { utc: "2026-04-17T00:00:00Z", sign: "aries", degree: 27.0 },
          nextFull: { utc: "2026-05-01T00:00:00Z", sign: "scorpio", degree: 11.0 },
          nextNew: { utc: "2026-05-16T00:00:00Z", sign: "taurus", degree: 25.0 },
          currentPhase: { name: "Waxing Gibbous", glyph: "🌔" },
        },
        displayConfig: { cycleAnchor: "current" },
      },
    };
    editor.commands.setContent({ type: "doc", content: [original] });
    const json = editor.getJSON();
    expect(
      json.content?.find((n) => n.type === "lunationBlock")?.attrs
    ).toEqual(original.attrs);
    editor.destroy();
  });

  it("transitsToBlock attrs preserved (all 9 attrs) through getJSON()/setContent", async () => {
    const macros = await loadAllMacros();
    const editor = new Editor({ extensions: [StarterKit, ...macros] });
    const original = {
      type: "transitsToBlock",
      attrs: {
        personId: "person-A",
        personName: "Alice",
        momentUTC: "2026-04-29T12:00:00Z",
        timezone: "America/New_York",
        orb: 1.0,
        includeMinors: false,
        cachedData: {
          aspects: [
            {
              transiting: "mars",
              natal: "sun",
              type: "trine",
              orb: 0.3,
              applying: true,
              natalHouse: 5,
            },
          ],
        },
        cachedAt: "2026-04-29T11:00:00Z",
        chartDataAt: "2026-04-29T10:00:00Z",
      },
    };
    editor.commands.setContent({ type: "doc", content: [original] });
    const json = editor.getJSON();
    const node = json.content?.find((n) => n.type === "transitsToBlock");
    expect(node?.attrs).toEqual(original.attrs);
    editor.destroy();
  });
});
