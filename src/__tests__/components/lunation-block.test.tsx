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

function makeNode(
  overrides?: Partial<{
    momentUTC: string;
    location: { lat: number; lng: number; name: string } | null;
    data: unknown;
    displayConfig: unknown;
  }>
) {
  return {
    attrs: {
      momentUTC: overrides?.momentUTC ?? "2026-04-29T12:00:00Z",
      location: overrides?.location ?? null,
      data:
        overrides?.data ?? {
          previousNew: { utc: "2026-04-17T00:00:00Z", sign: "aries", degree: 27.0 },
          nextFull: { utc: "2026-05-01T00:00:00Z", sign: "scorpio", degree: 11.0 },
          nextNew: { utc: "2026-05-16T00:00:00Z", sign: "taurus", degree: 25.0 },
          currentPhase: { name: "Waxing Gibbous", glyph: "🌔" },
        },
      displayConfig: overrides?.displayConfig ?? { cycleAnchor: "current" },
    },
  };
}

describe("LunationBlock extension", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("Node.create defines name='lunationBlock' with block/atom config", async () => {
    const { LunationBlock } = await import(
      "@/components/editor/extensions/macros/LunationBlock"
    );
    expect(LunationBlock.name).toBe("lunationBlock");
    const opts = (LunationBlock as unknown as {
      config: { group?: string; atom?: boolean; draggable?: boolean };
    }).config;
    expect(opts.group).toBe("block");
    expect(opts.atom).toBe(true);
  });
});

describe("LunationBlockView (Pattern 2 — frozen-at-insertion)", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("renders lunation cycle anchors from node.attrs.data without fetching (Pattern 2)", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    const { LunationBlockView } = await import(
      "@/components/editor/extensions/macros/LunationBlock/LunationBlockView"
    );
    const { container } = render(
      <LunationBlockView node={makeNode() as never} updateAttributes={vi.fn()} />
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    // Phase name from frozen attrs renders
    expect(container.textContent).toMatch(/Waxing Gibbous|Gibbous/);
  });

  it("displayConfig.cycleAnchor selects display style (current vs nextFull)", async () => {
    const { LunationBlockView } = await import(
      "@/components/editor/extensions/macros/LunationBlock/LunationBlockView"
    );
    const { container } = render(
      <LunationBlockView
        node={
          makeNode({ displayConfig: { cycleAnchor: "nextFull" } }) as never
        }
        updateAttributes={vi.fn()}
      />
    );
    // nextFull anchor: scorpio sign should appear in surface text
    expect(container.textContent?.toLowerCase()).toMatch(/scorpio|full/);
  });
});
