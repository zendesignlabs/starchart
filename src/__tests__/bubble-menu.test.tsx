import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

// Mock @tiptap/react/menus — BubbleMenu just renders children in tests
vi.mock("@tiptap/react/menus", () => ({
  BubbleMenu: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="bubble-menu">{children}</div>
  ),
}));

// Mock lucide-react icons
vi.mock("lucide-react", () => ({
  Bold: () => <span>Bold</span>,
  Italic: () => <span>Italic</span>,
  Strikethrough: () => <span>Strikethrough</span>,
  Highlighter: () => <span>Highlighter</span>,
  Code: () => <span>Code</span>,
  Link: () => <span>Link</span>,
  Library: () => <span>Library</span>,
  List: () => <span>List</span>,
  ListOrdered: () => <span>ListOrdered</span>,
  X: () => <span>X</span>,
  AlertTriangle: () => <span>AlertTriangle</span>,
}));

// Create a minimal mock editor
function createMockEditor(overrides?: Record<string, unknown>) {
  const chain = {
    focus: vi.fn().mockReturnThis(),
    toggleBold: vi.fn().mockReturnThis(),
    toggleItalic: vi.fn().mockReturnThis(),
    toggleStrike: vi.fn().mockReturnThis(),
    toggleHighlight: vi.fn().mockReturnThis(),
    toggleCode: vi.fn().mockReturnThis(),
    toggleHeading: vi.fn().mockReturnThis(),
    setLink: vi.fn().mockReturnThis(),
    run: vi.fn(),
  };

  return {
    chain: vi.fn().mockReturnValue(chain),
    isActive: vi.fn().mockReturnValue(false),
    state: {
      selection: { from: 0, to: 10 },
      doc: {
        textBetween: vi.fn().mockReturnValue("Hello world this is a test"),
        nodesBetween: vi.fn(),
      },
    },
    ...overrides,
    _chain: chain, // expose for assertions
  };
}

describe("BubbleMenuBar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders Bold, Italic, H2, H3, Link buttons", async () => {
    const { BubbleMenuBar } = await import("@/components/editor/BubbleMenuBar");
    const mockEditor = createMockEditor();

    render(<BubbleMenuBar editor={mockEditor as never} />);

    expect(screen.getByRole("button", { name: /bold/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /italic/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /bullet list/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /numbered list/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /link/i })).toBeInTheDocument();
  });

  it("clicking Bold calls editor.chain().focus().toggleBold().run()", async () => {
    const { BubbleMenuBar } = await import("@/components/editor/BubbleMenuBar");
    const mockEditor = createMockEditor();

    render(<BubbleMenuBar editor={mockEditor as never} />);

    fireEvent.click(screen.getByRole("button", { name: /bold/i }));

    expect(mockEditor.chain).toHaveBeenCalled();
    expect(mockEditor._chain.focus).toHaveBeenCalled();
    expect(mockEditor._chain.toggleBold).toHaveBeenCalled();
    expect(mockEditor._chain.run).toHaveBeenCalled();
  });

  it("clicking Italic calls editor.chain().focus().toggleItalic().run()", async () => {
    const { BubbleMenuBar } = await import("@/components/editor/BubbleMenuBar");
    const mockEditor = createMockEditor();

    render(<BubbleMenuBar editor={mockEditor as never} />);

    fireEvent.click(screen.getByRole("button", { name: /italic/i }));

    expect(mockEditor._chain.toggleItalic).toHaveBeenCalled();
    expect(mockEditor._chain.run).toHaveBeenCalled();
  });

  it("applies active class when editor.isActive('bold') is true", async () => {
    const { BubbleMenuBar } = await import("@/components/editor/BubbleMenuBar");
    const mockEditor = createMockEditor({
      isActive: vi.fn((mark: string) => mark === "bold"),
    });

    render(<BubbleMenuBar editor={mockEditor as never} />);

    const boldBtn = screen.getByRole("button", { name: /bold/i });
    // The active state uses data-active attribute based on plan spec
    expect(boldBtn.getAttribute("data-active")).toBe("true");

    const italicBtn = screen.getByRole("button", { name: /italic/i });
    expect(italicBtn.getAttribute("data-active")).toBe("false");
  });

  it("renders nothing when editor is null", async () => {
    const { BubbleMenuBar } = await import("@/components/editor/BubbleMenuBar");

    const { container } = render(<BubbleMenuBar editor={null} />);
    expect(container.firstChild).toBeNull();
  });

  // MACR-09: Save to Library button appears in bubble menu
  it("renders a 'Save to Library' button in the bubble menu", async () => {
    const { BubbleMenuBar } = await import("@/components/editor/BubbleMenuBar");
    const mockEditor = createMockEditor();

    render(<BubbleMenuBar editor={mockEditor as never} />);

    expect(
      screen.getByRole("button", { name: /save to library/i })
    ).toBeInTheDocument();
  });

  // MACR-11: MacroBlock detection — clicking Save to Library opens modal with warning when selection has macroBlock
  it("sets hasMacroWarning when selection contains a macroBlock node", async () => {
    const { BubbleMenuBar } = await import("@/components/editor/BubbleMenuBar");

    const mockEditor = createMockEditor({
      state: {
        selection: { from: 0, to: 10 },
        doc: {
          textBetween: vi.fn().mockReturnValue("Some text with macro"),
          nodesBetween: vi.fn().mockImplementation(
            (
              _from: number,
              _to: number,
              callback: (node: { type: { name: string } }) => void
            ) => {
              callback({ type: { name: "macroBlock" } });
            }
          ),
        },
      },
    });

    render(<BubbleMenuBar editor={mockEditor as never} />);

    fireEvent.click(screen.getByRole("button", { name: /save to library/i }));

    // Modal should open with warning message about macroBlock node
    // (user-facing copy calls these "interpretation blocks" per Library/Macros
    // naming decision — see team Decisions Log 2026-05-10).
    await waitFor(() => {
      expect(
        screen.getByText(/selection contains an interpretation block/i)
      ).toBeInTheDocument();
    });
  });
});
