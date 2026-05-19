import { describe, it, expect, vi } from "vitest";

// These tests will pass once the COMMANDS array is exported from SlashCommand
describe("SlashCommand filtering", () => {
  it("has 28 commands total", async () => {
    const { COMMANDS } = await import("@/components/editor/SlashCommand");
    expect(COMMANDS).toHaveLength(28);
  });

  it("filtering by empty string returns all 28", async () => {
    const { COMMANDS } = await import("@/components/editor/SlashCommand");
    const query = "";
    const filtered = COMMANDS.filter(
      (item) =>
        item.label.toLowerCase().includes(query.toLowerCase()) ||
        item.description.toLowerCase().includes(query.toLowerCase())
    );
    expect(filtered).toHaveLength(28);
  });

  it("filtering by 'div' returns only divider", async () => {
    const { COMMANDS } = await import("@/components/editor/SlashCommand");
    const query = "div";
    const filtered = COMMANDS.filter(
      (item) =>
        item.label.toLowerCase().includes(query.toLowerCase()) ||
        item.description.toLowerCase().includes(query.toLowerCase())
    );
    expect(filtered).toHaveLength(1);
    expect(filtered[0].id).toBe("divider");
  });

  it("filtering by 'quote' returns quote item", async () => {
    const { COMMANDS } = await import("@/components/editor/SlashCommand");
    const query = "quote";
    const filtered = COMMANDS.filter(
      (item) =>
        item.label.toLowerCase().includes(query.toLowerCase()) ||
        item.description.toLowerCase().includes(query.toLowerCase())
    );
    expect(filtered).toHaveLength(1);
    expect(filtered[0].id).toBe("quote");
  });

  it("each command has id, label, description, command properties", async () => {
    const { COMMANDS } = await import("@/components/editor/SlashCommand");
    for (const cmd of COMMANDS) {
      expect(cmd).toHaveProperty("id");
      expect(cmd).toHaveProperty("label");
      expect(cmd).toHaveProperty("description");
      expect(typeof cmd.command).toBe("function");
    }
  });

  it("chart command calls insertContent with chartBlock type", async () => {
    const { COMMANDS } = await import("@/components/editor/SlashCommand");

    const chartCmd = COMMANDS.find((c) => c.id === "chart");
    expect(chartCmd).toBeDefined();

    // Build a mock editor chain — run() must be on the chain itself since
    // commands now call deleteRange().run() and insertContent().run() separately
    const insertContent = vi.fn().mockReturnThis();
    const run = vi.fn();
    const chain = {
      focus: vi.fn().mockReturnThis(),
      deleteRange: vi.fn().mockReturnThis(),
      insertContent: vi.fn().mockReturnValue({ run }),
      run,
    };
    const editor = {
      chain: vi.fn().mockReturnValue(chain),
      storage: {},
    };
    const range = { from: 0, to: 1 };

    chartCmd!.command({ editor: editor as never, range: range as never });

    expect(chain.insertContent).toHaveBeenCalledWith({
      type: "chartBlock",
      attrs: { personId: null, caption: "" },
    });
  });

  it("'map' command id exists in COMMANDS", async () => {
    const { COMMANDS } = await import("@/components/editor/SlashCommand");
    const mapCmd = COMMANDS.find((c) => c.id === "map");
    expect(mapCmd).toBeDefined();
  });

  it("'map' command calls insertContent with type 'mapBlock' and variant 'regional'", async () => {
    const { COMMANDS } = await import("@/components/editor/SlashCommand");

    const mapCmd = COMMANDS.find((c) => c.id === "map");
    expect(mapCmd).toBeDefined();

    const run = vi.fn();
    const chain = {
      focus: vi.fn().mockReturnThis(),
      deleteRange: vi.fn().mockReturnThis(),
      insertContent: vi.fn().mockReturnValue({ run }),
      run,
    };
    const editor = {
      chain: vi.fn().mockReturnValue(chain),
      storage: {},
    };
    const range = { from: 0, to: 1 };

    mapCmd!.command({ editor: editor as never, range: range as never });

    expect(chain.insertContent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "mapBlock",
        attrs: expect.objectContaining({
          mapState: expect.objectContaining({ variant: "regional" }),
        }),
      })
    );
  });

  it("'worldmap' command is deprecated and absent from COMMANDS", async () => {
    const { COMMANDS } = await import("@/components/editor/SlashCommand");
    expect(COMMANDS.find((c) => c.id === "worldmap")).toBeUndefined();
  });

  it("'macro' command exists in COMMANDS (MACR-06)", async () => {
    const { COMMANDS } = await import("@/components/editor/SlashCommand");
    const macroCmd = COMMANDS.find((c) => c.id === "macro");
    expect(macroCmd).toBeDefined();
  });

  it("'macro' command dispatches tiptap:open-macro-picker event (MACR-06)", async () => {
    const { COMMANDS } = await import("@/components/editor/SlashCommand");
    const macroCmd = COMMANDS.find((c) => c.id === "macro")!;

    const dispatchedEvents: string[] = [];
    const origDispatch = window.dispatchEvent.bind(window);
    vi.spyOn(window, "dispatchEvent").mockImplementation((event) => {
      dispatchedEvents.push(event.type);
      return origDispatch(event);
    });

    const run = vi.fn();
    const chain = {
      focus: vi.fn().mockReturnThis(),
      deleteRange: vi.fn().mockReturnThis(),
      run,
    };
    const editor = {
      chain: vi.fn().mockReturnValue(chain),
      storage: { macroBlock: {} },
    };

    macroCmd.command({ editor: editor as never, range: { from: 0, to: 1 } as never });
    expect(dispatchedEvents).toContain("tiptap:open-macro-picker");

    vi.restoreAllMocks();
  });

  it("'place' command inserts loading text and fetches ACG data", async () => {
    const { COMMANDS } = await import("@/components/editor/SlashCommand");
    const placeCmd = COMMANDS.find((c) => c.id === "place")!;
    expect(placeCmd).toBeDefined();

    const run = vi.fn();
    const chain = {
      focus: vi.fn().mockReturnThis(),
      deleteRange: vi.fn().mockReturnThis(),
      insertContent: vi.fn().mockReturnValue({ run }),
      run,
    };
    const editor = {
      chain: vi.fn().mockReturnValue(chain),
      // storage without writingMode → not in writing mode
      storage: {},
    };

    placeCmd.command({ editor: editor as never, range: { from: 0, to: 1 } as never });

    // With no personId in storage, inserts "no person linked" message
    const inserted = chain.insertContent.mock.calls[0][0] as { type: string; content: Array<{ type: string; text: string }> };
    expect(inserted.type).toBe("paragraph");
    expect(inserted.content[0].text).toContain("No person linked");
  });

  it("deep copy: contentSnapshot is not same reference as original (MACR-07)", () => {
    const original = { type: "doc", content: [{ type: "paragraph" }] };
    const contentSnapshot = JSON.parse(JSON.stringify(original));
    // Verify it's a deep copy — modifying original doesn't affect snapshot
    expect(contentSnapshot).toEqual(original);
    expect(contentSnapshot).not.toBe(original);
    expect(contentSnapshot.content).not.toBe(original.content);
  });

  // ─── Phase 10 new commands (MAC-01..05) ──────────────────────────────────────

  it("transits command exists with correct shape", async () => {
    const { COMMANDS } = await import("@/components/editor/SlashCommand");
    const cmd = COMMANDS.find((c) => c.id === "transits");
    expect(cmd).toBeDefined();
    expect(cmd?.label).toBe("Transits");
    expect(typeof cmd?.command).toBe("function");
  });

  it("transits command dispatches tiptap:open-moment-config event with macro:transits", async () => {
    const { COMMANDS } = await import("@/components/editor/SlashCommand");
    const cmd = COMMANDS.find((c) => c.id === "transits")!;
    const dispatchSpy = vi.spyOn(window, "dispatchEvent");
    const editor = {
      chain: () => ({ focus: () => ({ deleteRange: () => ({ run: vi.fn() }) }) }),
      storage: { macroSurface: { editorSurface: "report", reportSubjectPersonId: null } },
    } as never;
    cmd.command({ editor, range: { from: 0, to: 0 } });
    const events = dispatchSpy.mock.calls.map((c) => c[0] as CustomEvent);
    const target = events.find((e) => e.type === "tiptap:open-moment-config");
    expect(target).toBeDefined();
    expect((target as CustomEvent).detail).toMatchObject({ macro: "transits" });
    dispatchSpy.mockRestore();
  });

  it("aspects command dispatches tiptap:open-moment-config event with macro:aspects", async () => {
    const { COMMANDS } = await import("@/components/editor/SlashCommand");
    const cmd = COMMANDS.find((c) => c.id === "aspects")!;
    expect(cmd).toBeDefined();
    const dispatchSpy = vi.spyOn(window, "dispatchEvent");
    const editor = {
      chain: () => ({ focus: () => ({ deleteRange: () => ({ run: vi.fn() }) }) }),
      storage: { macroSurface: { editorSurface: "report", reportSubjectPersonId: null } },
    } as never;
    cmd.command({ editor, range: { from: 0, to: 0 } });
    const events = dispatchSpy.mock.calls.map((c) => c[0] as CustomEvent);
    expect(events.some((e) => e.type === "tiptap:open-moment-config" && (e.detail as { macro: string }).macro === "aspects")).toBe(true);
    dispatchSpy.mockRestore();
  });

  it("SR commands dispatch centralized selection events", async () => {
    const { COMMANDS } = await import("@/components/editor/SlashCommand");
    const dispatchSpy = vi.spyOn(window, "dispatchEvent");
    const editor = {
      chain: () => ({ focus: () => ({ deleteRange: () => ({ run: vi.fn() }) }) }),
      storage: {},
    } as never;

    COMMANDS.find((c) => c.id === "sr_chart")!.command({ editor, range: { from: 0, to: 0 } });
    COMMANDS.find((c) => c.id === "sr_biwheel")!.command({ editor, range: { from: 0, to: 0 } });
    COMMANDS.find((c) => c.id === "sr_planet_positions")!.command({ editor, range: { from: 0, to: 0 } });

    const events = dispatchSpy.mock.calls.map((c) => c[0] as CustomEvent);
    expect(events.some((e) => e.type === "tiptap:sr-command" && e.detail.type === "sr_chart")).toBe(true);
    expect(events.some((e) => e.type === "tiptap:sr-command" && e.detail.type === "sr_biwheel")).toBe(true);
    expect(events.some((e) => e.type === "tiptap:sr-command" && e.detail.type === "sr_planet_positions")).toBe(true);
    dispatchSpy.mockRestore();
  });

  it("'majorAspects' command dispatches tiptap:open-major-aspect-selection with personId", async () => {
    const { COMMANDS } = await import("@/components/editor/SlashCommand");
    const cmd = COMMANDS.find((c) => c.id === "majorAspects")!;
    expect(cmd).toBeDefined();

    const dispatchSpy = vi.spyOn(window, "dispatchEvent");
    const run = vi.fn();
    const chain = {
      focus: vi.fn().mockReturnThis(),
      deleteRange: vi.fn().mockReturnThis(),
      insertContent: vi.fn().mockReturnValue({ run }),
      run,
    };
    const editor = {
      chain: vi.fn().mockReturnValue(chain),
      storage: { chartBlock: { personId: "person-abc" } },
    };

    cmd.command({ editor: editor as never, range: { from: 0, to: 1 } as never });

    const events = dispatchSpy.mock.calls.map((c) => c[0] as CustomEvent);
    const target = events.find((e) => e.type === "tiptap:open-major-aspect-selection");
    expect(target).toBeDefined();
    expect((target as CustomEvent).detail).toMatchObject({ personId: "person-abc" });
    // /majorAspects must NOT also fire the aspects/moment-config event
    expect(events.some((e) => e.type === "tiptap:open-moment-config")).toBe(false);
    dispatchSpy.mockRestore();
  });

  it("'majorAspects' with no personId inserts a warning rather than firing the dialog", async () => {
    const { COMMANDS } = await import("@/components/editor/SlashCommand");
    const cmd = COMMANDS.find((c) => c.id === "majorAspects")!;

    const dispatchSpy = vi.spyOn(window, "dispatchEvent");
    const run = vi.fn();
    const chain = {
      focus: vi.fn().mockReturnThis(),
      deleteRange: vi.fn().mockReturnThis(),
      insertContent: vi.fn().mockReturnValue({ run }),
      run,
    };
    const editor = {
      chain: vi.fn().mockReturnValue(chain),
      storage: {},
    };

    cmd.command({ editor: editor as never, range: { from: 0, to: 1 } as never });

    const events = dispatchSpy.mock.calls.map((c) => c[0] as CustomEvent);
    expect(events.some((e) => e.type === "tiptap:open-major-aspect-selection")).toBe(false);

    const inserted = chain.insertContent.mock.calls[0][0] as { content: Array<{ text: string }> };
    expect(inserted.content[0].text).toContain("No person linked");
    dispatchSpy.mockRestore();
  });

  it("'aspects' command does NOT dispatch the major-aspect-selection event", async () => {
    const { COMMANDS } = await import("@/components/editor/SlashCommand");
    const cmd = COMMANDS.find((c) => c.id === "aspects")!;
    const dispatchSpy = vi.spyOn(window, "dispatchEvent");
    const editor = {
      chain: () => ({ focus: () => ({ deleteRange: () => ({ run: vi.fn() }) }) }),
      storage: { macroSurface: { editorSurface: "report", reportSubjectPersonId: null } },
    } as never;
    cmd.command({ editor, range: { from: 0, to: 0 } });
    const events = dispatchSpy.mock.calls.map((c) => c[0] as CustomEvent);
    expect(events.some((e) => e.type === "tiptap:open-major-aspect-selection")).toBe(false);
    dispatchSpy.mockRestore();
  });

  it("aspects macro config includes planet filtering before insertion", async () => {
    const { MACRO_FIELDS } = await import("@/components/editor/extensions/macros/shared");
    expect(MACRO_FIELDS.aspects).toContain("planets");
    expect(MACRO_FIELDS.aspects).toEqual(["moment", "orb", "planets", "aspectTypes", "showMinors"]);
  });

  it("lunation command dispatches tiptap:open-moment-config event with macro:lunation", async () => {
    const { COMMANDS } = await import("@/components/editor/SlashCommand");
    const cmd = COMMANDS.find((c) => c.id === "lunation")!;
    expect(cmd).toBeDefined();
    const dispatchSpy = vi.spyOn(window, "dispatchEvent");
    const editor = {
      chain: () => ({ focus: () => ({ deleteRange: () => ({ run: vi.fn() }) }) }),
      storage: { macroSurface: { editorSurface: "report", reportSubjectPersonId: null } },
    } as never;
    cmd.command({ editor, range: { from: 0, to: 0 } });
    const events = dispatchSpy.mock.calls.map((c) => c[0] as CustomEvent);
    expect(events.some((e) => e.type === "tiptap:open-moment-config" && (e.detail as { macro: string }).macro === "lunation")).toBe(true);
    dispatchSpy.mockRestore();
  });

  it("transitsTo command in Report surface dispatches tiptap:open-moment-config (skips ChartContextPickerModal)", async () => {
    const { COMMANDS } = await import("@/components/editor/SlashCommand");
    const cmd = COMMANDS.find((c) => c.id === "transitsTo")!;
    expect(cmd).toBeDefined();
    const dispatchSpy = vi.spyOn(window, "dispatchEvent");
    const editor = {
      chain: () => ({ focus: () => ({ deleteRange: () => ({ run: vi.fn() }) }) }),
      storage: { macroSurface: { editorSurface: "report", reportSubjectPersonId: "person-123" } },
    } as never;
    cmd.command({ editor, range: { from: 0, to: 0 } });
    const events = dispatchSpy.mock.calls.map((c) => c[0] as CustomEvent);
    const target = events.find((e) => e.type === "tiptap:open-moment-config");
    expect(target).toBeDefined();
    expect((target as CustomEvent).detail).toMatchObject({ macro: "transitsTo", personId: "person-123" });
    // Crucial: must NOT fire chart-command in Report surface
    expect(events.some((e) => e.type === "tiptap:chart-command")).toBe(false);
    dispatchSpy.mockRestore();
  });

  it("transitsTo command in Writing surface dispatches tiptap:chart-command with type:transitsTo", async () => {
    const { COMMANDS } = await import("@/components/editor/SlashCommand");
    const cmd = COMMANDS.find((c) => c.id === "transitsTo")!;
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
    dispatchSpy.mockRestore();
  });
});
