import { describe, it, expect, vi, beforeEach } from "vitest";
import { render } from "@testing-library/react";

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

const SAMPLE_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><circle cx="300" cy="300" r="280" fill="none" stroke="#111"/></svg>';

function makeNode(
  overrides?: Partial<{
    momentUTC: string;
    location: { lat: number; lng: number; name: string } | null;
    svg: string | null;
  }>
) {
  return {
    attrs: {
      momentUTC: overrides?.momentUTC ?? "2026-04-29T12:00:00Z",
      location: overrides?.location ?? { lat: 0, lng: 0, name: "Test" },
      svg: overrides && "svg" in overrides ? overrides.svg : SAMPLE_SVG,
    },
  };
}

describe("TransitsBlock extension", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("Node.create defines name='transitsBlock' as an atomic block", async () => {
    const { TransitsBlock } = await import(
      "@/components/editor/extensions/macros/TransitsBlock"
    );
    expect(TransitsBlock.name).toBe("transitsBlock");
    const opts = (TransitsBlock as unknown as {
      config: { group?: string; atom?: boolean; draggable?: boolean };
    }).config;
    expect(opts.group).toBe("block");
    expect(opts.atom).toBe(true);
  });
});

describe("TransitsBlockView (Pattern 2 — frozen-at-insertion)", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("renders frozen SVG from node.attrs.svg without fetching (Pattern 2)", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    const { TransitsBlockView } = await import(
      "@/components/editor/extensions/macros/TransitsBlock/TransitsBlockView"
    );
    const { container } = render(
      <TransitsBlockView node={makeNode() as never} updateAttributes={vi.fn()} />
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    // Frozen SVG renders inline (innerHTML carries the <svg> markup)
    expect(container.querySelector("svg")).not.toBeNull();
  });

  it("renders timestamp from momentUTC attr (frozen at insertion)", async () => {
    const { TransitsBlockView } = await import(
      "@/components/editor/extensions/macros/TransitsBlock/TransitsBlockView"
    );
    const { container } = render(
      <TransitsBlockView
        node={makeNode({ momentUTC: "2025-01-15T20:00:00Z" }) as never}
        updateAttributes={vi.fn()}
      />
    );
    expect(container.textContent).toMatch(/(2025|January|Jan)/);
  });

  it("renders fallback text when svg attr is missing", async () => {
    const { TransitsBlockView } = await import(
      "@/components/editor/extensions/macros/TransitsBlock/TransitsBlockView"
    );
    const { container } = render(
      <TransitsBlockView
        node={makeNode({ svg: null }) as never}
        updateAttributes={vi.fn()}
      />
    );
    expect(container.textContent).toContain("Chart unavailable");
  });
});
