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
      displayConfig:
        overrides?.displayConfig ?? {
          orb: 1.0,
          aspectTypes: ["conjunction", "opposition", "square", "trine", "sextile"],
          showMinors: false,
        },
    },
  };
}

describe("AspectsBlock extension", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("Node.create defines name='aspectsBlock' with block/atom config", async () => {
    const { AspectsBlock } = await import(
      "@/components/editor/extensions/macros/AspectsBlock"
    );
    expect(AspectsBlock.name).toBe("aspectsBlock");
    const opts = (AspectsBlock as unknown as {
      config: { group?: string; atom?: boolean; draggable?: boolean };
    }).config;
    expect(opts.group).toBe("block");
    expect(opts.atom).toBe(true);
  });
});

describe("AspectsBlockView (Pattern 2 — frozen-at-insertion)", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("renders aspect rows from node.attrs.data.aspects without fetching (Pattern 2)", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    const { AspectsBlockView } = await import(
      "@/components/editor/extensions/macros/AspectsBlock/AspectsBlockView"
    );
    const { container } = render(
      <AspectsBlockView node={makeNode() as never} updateAttributes={vi.fn()} />
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    // Aspect content rendered (square aspect between sun & saturn)
    expect(container.textContent?.toLowerCase()).toMatch(/square|sun|saturn/);
  });

  it("header reflects displayConfig.orb (1.0° default)", async () => {
    const { AspectsBlockView } = await import(
      "@/components/editor/extensions/macros/AspectsBlock/AspectsBlockView"
    );
    const { container } = render(
      <AspectsBlockView
        node={
          makeNode({
            displayConfig: {
              orb: 2.5,
              aspectTypes: ["conjunction", "opposition", "square", "trine", "sextile"],
              showMinors: false,
            },
          }) as never
        }
        updateAttributes={vi.fn()}
      />
    );
    expect(container.textContent).toMatch(/2\.5/);
  });
});
