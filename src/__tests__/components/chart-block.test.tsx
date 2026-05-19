import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

// Mock @tiptap/react — NodeViewWrapper as passthrough div
vi.mock("@tiptap/react", () => ({
  NodeViewWrapper: ({
    children,
    className,
    ...props
  }: {
    children: React.ReactNode;
    className?: string;
    [key: string]: unknown;
  }) => (
    <div className={className} {...props}>
      {children}
    </div>
  ),
}));

// Minimal node prop factory
function makeNode(overrides?: { personId?: string | null; caption?: string }) {
  return {
    attrs: {
      personId: overrides?.personId ?? "person-123",
      caption: overrides?.caption ?? "Test caption",
    },
  };
}

describe("ChartBlockView", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders a loading skeleton when fetch is pending", async () => {
    // fetch never resolves during this test
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise(() => {
            /* never resolves */
          })
      )
    );

    const { ChartBlockView } = await import(
      "@/components/editor/extensions/ChartBlock/ChartBlockView"
    );

    const node = makeNode();
    const updateAttributes = vi.fn();

    render(<ChartBlockView node={node as never} updateAttributes={updateAttributes} />);

    // skeleton div should be present while loading
    const skeleton = document.querySelector(".animate-pulse");
    expect(skeleton).not.toBeNull();
  });

  it("renders SVG content via dangerouslySetInnerHTML after fetch resolves", async () => {
    const svgString = '<svg xmlns="http://www.w3.org/2000/svg"><circle r="10"/></svg>';
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          text: () => Promise.resolve(svgString),
        })
      )
    );

    const { ChartBlockView } = await import(
      "@/components/editor/extensions/ChartBlock/ChartBlockView"
    );

    const node = makeNode();
    const updateAttributes = vi.fn();

    render(<ChartBlockView node={node as never} updateAttributes={updateAttributes} />);

    await waitFor(() => {
      // after fetch resolves, the SVG should be in the DOM
      expect(document.querySelector("svg")).not.toBeNull();
    });
  });

  it("shows error state when fetch resolves with non-200", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve({
          ok: false,
          text: () => Promise.resolve(""),
        })
      )
    );

    const { ChartBlockView } = await import(
      "@/components/editor/extensions/ChartBlock/ChartBlockView"
    );

    const node = makeNode();
    const updateAttributes = vi.fn();

    render(<ChartBlockView node={node as never} updateAttributes={updateAttributes} />);

    await waitFor(() => {
      expect(
        screen.getByText(/chart not yet calculated/i)
      ).toBeInTheDocument();
    });
  });

  it("calls updateAttributes with new text when caption blurs", async () => {
    const svgString = "<svg></svg>";
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          text: () => Promise.resolve(svgString),
        })
      )
    );

    const { ChartBlockView } = await import(
      "@/components/editor/extensions/ChartBlock/ChartBlockView"
    );

    const node = makeNode({ caption: "Initial caption" });
    const updateAttributes = vi.fn();

    render(<ChartBlockView node={node as never} updateAttributes={updateAttributes} />);

    await waitFor(() => {
      expect(document.querySelector("[contenteditable]")).not.toBeNull();
    });

    const caption = document.querySelector("p[contenteditable]") as HTMLParagraphElement;
    expect(caption).not.toBeNull();

    // Simulate typing then blurring
    Object.defineProperty(caption, "textContent", {
      value: "New caption text",
      writable: true,
    });
    fireEvent.blur(caption);

    expect(updateAttributes).toHaveBeenCalledWith({ caption: "New caption text" });
  });

  it("caption is not empty when node.attrs.caption is pre-populated", async () => {
    const svgString = "<svg></svg>";
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          text: () => Promise.resolve(svgString),
        })
      )
    );

    const { ChartBlockView } = await import(
      "@/components/editor/extensions/ChartBlock/ChartBlockView"
    );

    const node = makeNode({ caption: "Pre-populated caption" });
    const updateAttributes = vi.fn();

    render(<ChartBlockView node={node as never} updateAttributes={updateAttributes} />);

    await waitFor(() => {
      expect(screen.getByText("Pre-populated caption")).toBeInTheDocument();
    });
  });
});
