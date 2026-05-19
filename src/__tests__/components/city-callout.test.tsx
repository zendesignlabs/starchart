import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

// Mock @tiptap/react — NodeViewWrapper and NodeViewContent as passthrough divs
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
  NodeViewContent: ({ className }: { className?: string }) => (
    <div className={className} data-testid="node-view-content" />
  ),
}));

// Mock lucide-react
vi.mock("lucide-react", () => ({
  RefreshCw: ({ className }: { className?: string }) => (
    <svg data-testid="refresh-icon" className={className} />
  ),
}));

type CityResult = {
  id: string;
  name: string;
  country: string;
  countryCode: string;
  adminRegion: string | null;
  lat: number;
  lng: number;
  population: number;
  isSpiritualSite: boolean;
  spiritualTier: number | null;
};

function makeCity(overrides?: Partial<CityResult>): CityResult {
  return {
    id: "city-1",
    name: "Varanasi",
    country: "India",
    countryCode: "IN",
    adminRegion: "Uttar Pradesh",
    lat: 25.32,
    lng: 83.0,
    population: 1200000,
    isSpiritualSite: false,
    spiritualTier: null,
    ...overrides,
  };
}

function makeProps(overrides?: {
  cities?: CityResult[];
  lineLabel?: string;
  lineType?: string;
  personId?: string;
  updateAttributes?: ReturnType<typeof vi.fn>;
}) {
  return {
    node: {
      attrs: {
        cities: overrides?.cities ?? [],
        lineLabel: overrides?.lineLabel ?? "",
        lineType: overrides?.lineType ?? "",
      },
    },
    updateAttributes: overrides?.updateAttributes ?? vi.fn(),
    editor: {
      storage: {
        cityCallout: overrides?.personId !== undefined
          ? { personId: overrides.personId }
          : undefined,
      },
    },
  };
}

describe("CityCalloutView", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it("shows 'No cities loaded' when cities array is empty (CITY-09)", async () => {
    const { CityCalloutView } = await import(
      "@/components/editor/extensions/CityCallout/CityCalloutView"
    );
    const props = makeProps();
    render(<CityCalloutView {...(props as never)} />);
    expect(screen.getByText(/No cities loaded/i)).toBeInTheDocument();
  });

  it("shows 'Refresh cities' button when cities empty and personId available (CITY-09)", async () => {
    const { CityCalloutView } = await import(
      "@/components/editor/extensions/CityCallout/CityCalloutView"
    );
    const props = makeProps({ personId: "person-123" });
    render(<CityCalloutView {...(props as never)} />);
    expect(screen.getByText("Refresh cities")).toBeInTheDocument();
  });

  it("does NOT show 'Refresh cities' button when personId is undefined (CITY-09)", async () => {
    const { CityCalloutView } = await import(
      "@/components/editor/extensions/CityCallout/CityCalloutView"
    );
    const props = makeProps(); // no personId
    render(<CityCalloutView {...(props as never)} />);
    expect(screen.queryByText("Refresh cities")).toBeNull();
  });

  it("renders city names when cities array is populated (CITY-09)", async () => {
    const { CityCalloutView } = await import(
      "@/components/editor/extensions/CityCallout/CityCalloutView"
    );
    const props = makeProps({
      cities: [makeCity({ name: "Varanasi" }), makeCity({ id: "city-2", name: "Rishikesh" })],
    });
    render(<CityCalloutView {...(props as never)} />);
    expect(screen.getByText(/Varanasi/)).toBeInTheDocument();
    expect(screen.getByText(/Rishikesh/)).toBeInTheDocument();
  });

  it("shows refresh icon button when cities populated and personId set (CITY-09)", async () => {
    const { CityCalloutView } = await import(
      "@/components/editor/extensions/CityCallout/CityCalloutView"
    );
    const props = makeProps({
      cities: [makeCity()],
      personId: "person-123",
    });
    render(<CityCalloutView {...(props as never)} />);
    expect(screen.getByTestId("refresh-icon")).toBeInTheDocument();
  });

  it("does NOT show refresh icon when cities populated but no personId (CITY-09)", async () => {
    const { CityCalloutView } = await import(
      "@/components/editor/extensions/CityCallout/CityCalloutView"
    );
    const props = makeProps({
      cities: [makeCity()],
    });
    render(<CityCalloutView {...(props as never)} />);
    expect(screen.queryByTestId("refresh-icon")).toBeNull();
  });

  it("clicking 'Refresh cities' opens the line picker and fetches lines (CITY-09)", async () => {
    const mockLines = [
      { planet: "Sun", lineType: "AC", coordinates: [[10, 20]] },
      { planet: "Moon", lineType: "MC", coordinates: [[30, 40]] },
    ];

    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ lines: mockLines }),
        })
      )
    );

    const { CityCalloutView } = await import(
      "@/components/editor/extensions/CityCallout/CityCalloutView"
    );
    const props = makeProps({ personId: "person-123" });
    render(<CityCalloutView {...(props as never)} />);

    fireEvent.click(screen.getByText("Refresh cities"));

    // Should show loading state
    await waitFor(() => {
      expect(screen.getByText(/Loading lines/i)).toBeInTheDocument();
    });

    // Then show the loaded lines in dropdown
    await waitFor(() => {
      expect(screen.getByText("Sun AC")).toBeInTheDocument();
      expect(screen.getByText("Moon MC")).toBeInTheDocument();
    });

    expect(fetch).toHaveBeenCalledWith("/api/maps/lines/person-123");
  });

  it("clicking Load calls /api/cities/near-line and updateAttributes (CITY-09)", async () => {
    const mockLines = [
      { planet: "Sun", lineType: "AC", coordinates: [[10, 20]] },
    ];
    const mockCities = [makeCity({ id: "c1", name: "Varanasi" })];

    vi.stubGlobal(
      "fetch",
      vi.fn()
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ lines: mockLines }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({
              clusters: [{ label: "Cluster 1", cities: mockCities }],
            }),
        })
    );

    const updateAttributes = vi.fn();
    const { CityCalloutView } = await import(
      "@/components/editor/extensions/CityCallout/CityCalloutView"
    );
    const props = makeProps({ personId: "person-123", updateAttributes });
    render(<CityCalloutView {...(props as never)} />);

    fireEvent.click(screen.getByText("Refresh cities"));

    // Wait for lines to load
    await waitFor(() => {
      expect(screen.getByText("Sun AC")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText("Load"));

    await waitFor(() => {
      expect(updateAttributes).toHaveBeenCalledWith({
        cities: mockCities,
        lineLabel: "Sun",
        lineType: "AC",
      });
    });

    expect(fetch).toHaveBeenCalledWith("/api/cities/near-line", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        queryType: "acg-line",
        coordinates: mockLines[0].coordinates,
      }),
    });
  });

  it("shows 'Failed to load' error when lines fetch fails (CITY-09)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve({
          ok: false,
          json: () => Promise.resolve({}),
        })
      )
    );

    const { CityCalloutView } = await import(
      "@/components/editor/extensions/CityCallout/CityCalloutView"
    );
    const props = makeProps({ personId: "person-123" });
    render(<CityCalloutView {...(props as never)} />);

    fireEvent.click(screen.getByText("Refresh cities"));

    await waitFor(() => {
      expect(screen.getByText(/Failed to load/i)).toBeInTheDocument();
    });
  });

  it("Cancel button closes the picker (CITY-09)", async () => {
    const mockLines = [{ planet: "Sun", lineType: "AC", coordinates: [[10, 20]] }];
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ lines: mockLines }),
        })
      )
    );

    const { CityCalloutView } = await import(
      "@/components/editor/extensions/CityCallout/CityCalloutView"
    );
    const props = makeProps({ personId: "person-123" });
    render(<CityCalloutView {...(props as never)} />);

    fireEvent.click(screen.getByText("Refresh cities"));

    await waitFor(() => {
      expect(screen.getByText("Cancel")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText("Cancel"));

    expect(screen.queryByText("Cancel")).toBeNull();
  });

  it("NodeViewContent is always rendered below city list (CITY-09)", async () => {
    const { CityCalloutView } = await import(
      "@/components/editor/extensions/CityCallout/CityCalloutView"
    );
    const props = makeProps({ personId: "person-123" });
    render(<CityCalloutView {...(props as never)} />);
    expect(screen.getByTestId("node-view-content")).toBeInTheDocument();
  });

  it("spiritual sites are highlighted with yellow star marker (CITY-09)", async () => {
    const { CityCalloutView } = await import(
      "@/components/editor/extensions/CityCallout/CityCalloutView"
    );
    const props = makeProps({
      cities: [makeCity({ isSpiritualSite: true, name: "Varanasi" })],
    });
    const { container } = render(<CityCalloutView {...(props as never)} />);
    const starMarker = container.querySelector(".text-accent-yellow.font-bold");
    expect(starMarker).not.toBeNull();
  });

  it("header shows lineLabel and lineType from attrs (CITY-09)", async () => {
    const { CityCalloutView } = await import(
      "@/components/editor/extensions/CityCallout/CityCalloutView"
    );
    const props = makeProps({ lineLabel: "Sun", lineType: "AC" });
    render(<CityCalloutView {...(props as never)} />);
    expect(screen.getByText(/Cities near Sun AC/i)).toBeInTheDocument();
  });
});
