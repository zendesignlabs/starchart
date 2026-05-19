import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";

// Mock next/navigation
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
  usePathname: () => "/admin/reports/test-id",
}));

// Mock next/link
vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

// Mock @tiptap/react/menus
vi.mock("@tiptap/react/menus", () => ({
  BubbleMenu: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="bubble-menu">{children}</div>
  ),
}));

// The Editor auto-fires generateReport() on mount when initialContent is empty.
// That hook fans out to /api/macros, /api/people/.../chart-data, /api/maps/lines,
// /api/parans, then calls into natal/relocation templates against shaped chart
// data. None of that is what these UI render tests are exercising — and the
// natal template throws on placeholder fetch responses, surfacing as an
// unhandled rejection. Stub the hook to a no-op so the editor mount stays
// purely about render assertions.
vi.mock("@/hooks/useGenerateReport", () => ({
  useGenerateReport: () => ({
    generate: vi.fn().mockResolvedValue({ doc: null, title: null }),
    isGenerating: false,
  }),
}));

// Mock @tiptap/react
vi.mock("@tiptap/react", () => ({
  useEditor: vi.fn().mockReturnValue({
    chain: () => ({
      focus: () => ({ toggleBold: () => ({ run: vi.fn() }), toggleItalic: () => ({ run: vi.fn() }), toggleHeading: () => ({ run: vi.fn() }), run: vi.fn() }),
    }),
    isActive: vi.fn().mockReturnValue(false),
    getJSON: vi.fn().mockReturnValue({ type: "doc", content: [] }),
    state: { selection: { from: 0, to: 0 } },
    view: { domAtPos: vi.fn().mockReturnValue({ node: document.createElement("div") }) },
    destroy: vi.fn(),
  }),
  EditorContent: ({ editor }: { editor: unknown }) => (
    <div data-testid="editor-content" />
  ),
}));

// Mock use-debounce
vi.mock("use-debounce", () => ({
  useDebouncedCallback: (fn: (...args: unknown[]) => unknown) => fn,
}));

// Mock lucide-react
vi.mock("lucide-react", () => ({
  Bold: () => <span>Bold</span>,
  Italic: () => <span>Italic</span>,
  Link: () => <span>Link</span>,
  Library: () => <span>Library</span>,
  Check: () => <span>Check</span>,
  Loader2: () => <span>Loader</span>,
  AlertCircle: () => <span>Alert</span>,
  X: () => <span>X</span>,
  AlertTriangle: () => <span>AlertTriangle</span>,
  BookOpen: () => <span>BookOpen</span>,
  MapPin: () => <span>MapPin</span>,
  Circle: () => <span>Circle</span>,
  Map: () => <span>Map</span>,
  Globe: () => <span>Globe</span>,
  Image: () => <span>Image</span>,
  Minus: () => <span>Minus</span>,
  Quote: () => <span>Quote</span>,
  Plus: () => <span>Plus</span>,
  Heading1: () => <span>Heading1</span>,
  Heading2: () => <span>Heading2</span>,
  Heading3: () => <span>Heading3</span>,
  List: () => <span>List</span>,
  ListOrdered: () => <span>ListOrdered</span>,
  Table2: () => <span>Table2</span>,
  LayoutGrid: () => <span>LayoutGrid</span>,
  Sparkles: () => <span>Sparkles</span>,
  Stars: () => <span>Stars</span>,
  ChevronRight: () => <span>ChevronRight</span>,
  ChevronDown: () => <span>ChevronDown</span>,
  MapPin: () => <span>MapPin</span>,
  Strikethrough: () => <span>Strikethrough</span>,
  Highlighter: () => <span>Highlighter</span>,
  Code: () => <span>Code</span>,
  StickyNote: () => <span>StickyNote</span>,
  Download: () => <span>Download</span>,
  Unlink: () => <span>Unlink</span>,
}));

// Mock @tiptap/starter-kit
vi.mock("@tiptap/starter-kit", () => ({
  default: {},
}));

// Mock @tiptap/extension-highlight
vi.mock("@tiptap/extension-highlight", () => ({
  default: {},
}));

// Mock @tiptap/extension-table (all-in-one)
vi.mock("@tiptap/extension-table", () => ({
  Table: { configure: vi.fn().mockReturnValue({}) },
  TableRow: {},
  TableCell: {},
  TableHeader: {},
}));

// Mock @tiptap/extension-placeholder
vi.mock("@tiptap/extension-placeholder", () => ({
  default: { configure: vi.fn().mockReturnValue({}) },
}));

// Mock @tiptap/suggestion
vi.mock("@tiptap/suggestion", () => ({
  default: vi.fn(),
}));

// Mock @tiptap/core
const mockNodeInstance = { extend: vi.fn().mockReturnValue({}) };
vi.mock("@tiptap/core", () => ({
  Extension: {
    create: vi.fn().mockReturnValue({}),
  },
  Node: {
    create: vi.fn().mockReturnValue(mockNodeInstance),
  },
}));

describe("Editor component", () => {
  const defaultProps = {
    reportId: "test-report-id",
    initialContent: { type: "doc", content: [] },
    initialUpdatedAt: "2024-01-01T10:00:00.000Z",
    personName: "Jane Doe",
    personId: "person-1",
    reportTitle: "Test Report",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    // The Editor auto-fires generateReport() on mount when initialContent is
    // empty. That hook fans out to /api/macros (expects an array), /api/people
    // /:id/chart-data, /api/maps/lines/:id, /api/people/:id, /api/parans/:id,
    // and finally PATCHes /api/reports/:id. The previous mock returned a
    // single object for every URL, which made `(macrosData ?? []).map` throw
    // — surfacing as an unhandled rejection in test output. Make the mock
    // URL-aware so each endpoint returns a shape the generator accepts.
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) => {
        const url = typeof input === "string" ? input : input.toString();
        if (url.includes("/api/macros")) {
          return Promise.resolve({ ok: true, json: async () => [] });
        }
        if (url.includes("/api/maps/lines/")) {
          return Promise.resolve({ ok: true, json: async () => ({ lines: [] }) });
        }
        if (url.includes("/api/parans/")) {
          return Promise.resolve({ ok: true, json: async () => ({ parans: [] }) });
        }
        // /api/people/:id/chart-data, /api/people/:id, /api/reports/:id PATCH
        return Promise.resolve({
          ok: true,
          json: async () => ({
            id: "test-report-id",
            updatedAt: "2024-01-01T10:00:00.000Z",
          }),
        });
      }),
    );
  });

  it("renders editor content area", async () => {
    const { Editor } = await import("@/components/editor/Editor");
    render(<Editor {...defaultProps} />);

    expect(screen.getByTestId("editor-content")).toBeInTheDocument();
  });

  it("shows 'Saved' status initially", async () => {
    const { Editor } = await import("@/components/editor/Editor");
    render(<Editor {...defaultProps} />);

    expect(screen.getByText(/saved/i)).toBeInTheDocument();
  });

  it("renders the report title in the header", async () => {
    const { Editor } = await import("@/components/editor/Editor");
    render(<Editor {...defaultProps} />);

    expect(screen.getByText("Test Report")).toBeInTheDocument();
  });

  it("renders person name breadcrumb", async () => {
    const { Editor } = await import("@/components/editor/Editor");
    render(<Editor {...defaultProps} />);

    expect(screen.getByText("Jane Doe")).toBeInTheDocument();
  });
});
