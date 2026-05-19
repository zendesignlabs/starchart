import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

// MapBlockView is a thin presentational wrapper around the (heavy) MapConfigModal.
// The interactive MapLibre/MapTiler surface lives inside MapConfigModal — we mock
// it out here so MapBlockView tests stay focused on the wrapper's branches:
//   - no staticImage → "Map not configured yet" placeholder + Configure button
//   - staticImage    → <img src=...> with caption
//   - capturing flag → "Generating map image..." status
//   - captureError   → error message + Retry button
//
// LEG-007 (RESOLVED 2026-05-10): mapbox-gl removed; maplibre-gl + MapTiler
// in place. The previous test file mocked mapbox-gl internals and asserted
// that MapBlockView itself fetched ACG lines — neither is true any more.
// Rewrite per Zen's policy.

vi.mock("@/components/editor/extensions/MapBlock/MapConfigModal", () => ({
  MapConfigModal: ({
    isOpen,
    onClose,
    onApply,
    personId,
  }: {
    isOpen: boolean;
    onClose: () => void;
    onApply: (state: unknown, image: Blob | null) => void;
    personId?: string | null;
  }) => {
    if (!isOpen) return null;
    return (
      <div data-testid="map-config-modal" data-person-id={personId ?? ""}>
        <button onClick={onClose}>close-modal</button>
        <button
          onClick={() =>
            onApply(
              {
                variant: "regional",
                viewport: { center: [0, 30], zoom: 6, bearing: 0, pitch: 0 },
                lines: [],
                style: { baseStyle: "dataviz-dark", lineOpacity: 1 },
                staticImage: null,
              },
              null,
            )
          }
        >
          apply-empty
        </button>
      </div>
    );
  },
}));

// NodeViewWrapper as passthrough div (no tiptap-internal context required).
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

type MapBlockNode = {
  attrs: {
    mapState: unknown;
    caption: string;
    variant: "regional" | "world";
    personId: string | null;
    chartLabel?: string;
  };
};

function makeNode(overrides?: Partial<MapBlockNode["attrs"]>): MapBlockNode {
  return {
    attrs: {
      mapState: null,
      caption: "",
      variant: "regional",
      personId: "person-abc",
      chartLabel: "",
      ...overrides,
    },
  };
}

function makeEditor(docId: string | null = "doc-1", docType: "report" | "writing" = "report") {
  return {
    extensionStorage: {
      mapBlock: { docId, docType },
    },
  } as never;
}

describe("MapBlockView", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.resetModules();
  });

  it("shows a 'Map not configured yet' placeholder when staticImage is absent", async () => {
    const { MapBlockView } = await import(
      "@/components/editor/extensions/MapBlock/MapBlockView"
    );

    render(
      <MapBlockView
        node={makeNode() as never}
        updateAttributes={vi.fn()}
        editor={makeEditor()}
      />,
    );

    expect(screen.getByText(/map not configured yet/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /configure map/i }),
    ).toBeInTheDocument();
  });

  it("renders the static image when mapState.staticImage is populated", async () => {
    const { MapBlockView } = await import(
      "@/components/editor/extensions/MapBlock/MapBlockView"
    );

    const node = makeNode({
      caption: "Pacific NW lines",
      mapState: {
        variant: "regional",
        viewport: { center: [-120, 49], zoom: 5, bearing: 0, pitch: 0 },
        lines: [],
        style: { baseStyle: "dataviz-dark", lineOpacity: 1 },
        staticImage: {
          url: "https://r2.example/maps/abc.png",
          generatedAt: "2026-05-15T00:00:00Z",
          width: 720,
          height: 360,
        },
      },
    });

    render(
      <MapBlockView
        node={node as never}
        updateAttributes={vi.fn()}
        editor={makeEditor()}
      />,
    );

    const img = screen.getByRole("img", { name: /pacific nw lines/i }) as HTMLImageElement;
    expect(img).toBeInTheDocument();
    expect(img.src).toBe("https://r2.example/maps/abc.png");
    expect(img.width).toBe(720);
    expect(img.height).toBe(360);
  });

  it("clicking 'Configure Map' opens the MapConfigModal with the node's personId", async () => {
    const { MapBlockView } = await import(
      "@/components/editor/extensions/MapBlock/MapBlockView"
    );

    render(
      <MapBlockView
        node={makeNode({ personId: "person-xyz" }) as never}
        updateAttributes={vi.fn()}
        editor={makeEditor()}
      />,
    );

    expect(screen.queryByTestId("map-config-modal")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /configure map/i }));
    const modal = screen.getByTestId("map-config-modal");
    expect(modal).toBeInTheDocument();
    expect(modal.getAttribute("data-person-id")).toBe("person-xyz");
  });

  it("renders the caption pre-populated from node.attrs.caption", async () => {
    const { MapBlockView } = await import(
      "@/components/editor/extensions/MapBlock/MapBlockView"
    );

    render(
      <MapBlockView
        node={makeNode({ caption: "British Columbia lines" }) as never}
        updateAttributes={vi.fn()}
        editor={makeEditor()}
      />,
    );

    expect(screen.getByText("British Columbia lines")).toBeInTheDocument();
  });
});

describe("MapBlock extension", () => {
  it("registers as an atom block node named 'mapBlock' that is draggable", async () => {
    const { MapBlock } = await import(
      "@/components/editor/extensions/MapBlock/index"
    );

    expect(MapBlock.config.name).toBe("mapBlock");
    expect(MapBlock.config.atom).toBe(true);
    expect(MapBlock.config.group).toBe("block");
    expect(MapBlock.config.draggable).toBe(true);
  });

  it("declares the post-MapTiler attribute defaults", async () => {
    const { MapBlock } = await import(
      "@/components/editor/extensions/MapBlock/index"
    );
    // @ts-expect-error accessing internal create result
    const attrs = MapBlock.config.addAttributes?.();
    expect(attrs).toBeDefined();
    expect(attrs?.variant?.default).toBe("regional");
    expect(attrs?.mapState?.default).toBeNull();
    expect(attrs?.caption?.default).toBe("");
    expect(attrs?.personId?.default).toBeNull();
    expect(attrs?.chartContextId?.default).toBeNull();
    expect(attrs?.chartLabel?.default).toBe("");
  });
});
