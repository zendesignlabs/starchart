import { describe, it, expect } from "vitest";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

describe("Pattern 2 enforcement (MAC-06)", () => {
  const STATIC_VIEW_FILES = [
    "src/components/editor/extensions/macros/TransitsBlock/TransitsBlockView.tsx",
    "src/components/editor/extensions/macros/AspectsBlock/AspectsBlockView.tsx",
    "src/components/editor/extensions/macros/LunationBlock/LunationBlockView.tsx",
  ];

  for (const path of STATIC_VIEW_FILES) {
    it(`${path} contains NO useEffect+fetch (frozen-at-insertion contract)`, async () => {
      const src = await readFile(resolve(path), "utf8");
      // Disallow any useEffect block that contains a fetch( call
      // Multi-line regex covers both patterns:
      //   useEffect(() => { fetch(...)
      //   useEffect(() => {\n  ...\n  fetch(
      const useEffectFetch = /useEffect\s*\([\s\S]*?fetch\s*\(/m;
      expect(src).not.toMatch(useEffectFetch);
      // Belt-and-suspenders: no fetch calls AT ALL in static views
      expect(src).not.toMatch(/\bfetch\s*\(/);
    });
  }

  it("TransitsToBlockView CAN contain useEffect+fetch (this is the hybrid block)", async () => {
    // Inverse — sanity check that we're not over-restrictive
    const src = await readFile(
      resolve(
        "src/components/editor/extensions/macros/TransitsToBlock/TransitsToBlockView.tsx"
      ),
      "utf8"
    );
    // /transits-to is allowed to fetch — this test asserts the file exists and is not mistakenly empty
    expect(src.length).toBeGreaterThan(100);
  });
});
