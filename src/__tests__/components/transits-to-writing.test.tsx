import { describe, it, expect, vi, beforeEach } from "vitest";

describe("transitsTo command — Writing surface flow (MAC-05)", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("dispatches tiptap:chart-command with type:transitsTo when editorSurface is 'writing'", async () => {
    const { COMMANDS } = await import("@/components/editor/SlashCommand");
    const cmd = COMMANDS.find((c) => c.id === "transitsTo")!;
    expect(cmd).toBeDefined();
    const dispatchSpy = vi.spyOn(window, "dispatchEvent");
    const editor = {
      chain: () => ({ focus: () => ({ deleteRange: () => ({ run: vi.fn() }) }) }),
      storage: { macroSurface: { editorSurface: "writing", reportSubjectPersonId: null } },
    } as never;
    cmd.command({ editor, range: { from: 0, to: 0 } });
    const events = dispatchSpy.mock.calls.map((c) => c[0] as CustomEvent);
    const target = events.find((e) => e.type === "tiptap:chart-command");
    expect(target).toBeDefined();
    expect((target as CustomEvent).detail).toMatchObject({ type: "transitsTo" });
    // Crucial — must NOT fire moment-config event in Writing surface (modal opens first)
    expect(events.some((e) => e.type === "tiptap:open-moment-config")).toBe(false);
    dispatchSpy.mockRestore();
  });

  it("Editor.tsx pendingCommand handler accepts transitsTo type (handleChartContextConfirm switch case)", async () => {
    // Static-grep guard: ensure Editor.tsx has a switch case for "transitsTo"
    const fs = await import("node:fs/promises");
    const editorSrc = await fs.readFile("src/components/editor/Editor.tsx", "utf8");
    expect(editorSrc).toContain('case "transitsTo"');
  });
});
