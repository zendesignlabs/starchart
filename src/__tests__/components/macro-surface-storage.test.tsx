import { describe, it, expect } from "vitest";

describe("MacroSurfaceStorage", () => {
  it("editorSurface is 'report' when mode === 'report'", async () => {
    const { createMacroSurfaceStorage } = await import(
      "@/components/editor/extensions/macros/MacroSurfaceStorage"
    );
    const ext = createMacroSurfaceStorage({ mode: "report", personId: "person-X" });
    const storage = (
      ext as unknown as { config: { addStorage: () => unknown } }
    ).config.addStorage();
    expect(storage).toEqual({
      editorSurface: "report",
      reportSubjectPersonId: "person-X",
    });
  });

  it("editorSurface is 'writing' when mode === 'writing' (reportSubjectPersonId is null)", async () => {
    const { createMacroSurfaceStorage } = await import(
      "@/components/editor/extensions/macros/MacroSurfaceStorage"
    );
    const ext = createMacroSurfaceStorage({ mode: "writing", personId: "person-X" });
    const storage = (
      ext as unknown as { config: { addStorage: () => unknown } }
    ).config.addStorage();
    expect(storage).toEqual({
      editorSurface: "writing",
      reportSubjectPersonId: null,
    });
  });

  it("editorSurface is defined when mode === 'macro' (defensive default — never undefined)", async () => {
    const { createMacroSurfaceStorage } = await import(
      "@/components/editor/extensions/macros/MacroSurfaceStorage"
    );
    const ext = createMacroSurfaceStorage({ mode: "macro", personId: undefined });
    const storage = (
      ext as unknown as { config: { addStorage: () => { editorSurface: string } } }
    ).config.addStorage();
    expect(storage.editorSurface).toBeDefined();
    expect(["report", "writing"]).toContain(storage.editorSurface);
  });
});
