import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// Mock nanoid — always returns a predictable ID
vi.mock("nanoid", () => ({
  nanoid: () => "test-id-1234",
}));

// Mock lucide-react icons used in ChartContextPickerModal
vi.mock("lucide-react", () => ({
  X: ({ className, strokeWidth }: { className?: string; strokeWidth?: number }) => (
    <svg data-testid="x-icon" className={className} strokeWidth={strokeWidth} />
  ),
  ChevronRight: ({ className }: { className?: string }) => (
    <svg data-testid="chevron-right-icon" className={className} />
  ),
  Clock: ({ className }: { className?: string }) => (
    <svg data-testid="clock-icon" className={className} />
  ),
  Users: ({ className }: { className?: string }) => (
    <svg data-testid="users-icon" className={className} />
  ),
  Plus: ({ className }: { className?: string }) => (
    <svg data-testid="plus-icon" className={className} />
  ),
}));

// Mock geocode
vi.mock("@/lib/geocode", () => ({
  geocode: vi.fn(),
}));

import type { ChartContextPerson, ChartContextCurrentTransits } from "@/types/writing";

const mockOnConfirm = vi.fn();
const mockOnClose = vi.fn();

const mockPersonContext: ChartContextPerson = {
  id: "ctx-1",
  source: "person",
  personId: "person-1",
  personName: "Sarah Chen",
};

const defaultProps = {
  isOpen: true,
  onClose: mockOnClose,
  onConfirm: mockOnConfirm,
  existingContexts: [],
  defaultTransitLat: null,
  defaultTransitLng: null,
  defaultTransitName: null,
};

function mockFetchWithPeople(people = [{ id: "p1", name: "Jane Doe", birthDatetime: "1988-03-01T00:00:00Z" }]) {
  vi.stubGlobal(
    "fetch",
    vi.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve(people),
      })
    )
  );
}

describe("ChartContextPickerModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it("renders all four sections when open", async () => {
    mockFetchWithPeople();

    const { ChartContextPickerModal } = await import(
      "@/components/editor/ChartContextPickerModal"
    );

    render(
      <ChartContextPickerModal
        {...defaultProps}
        existingContexts={[mockPersonContext]}
      />
    );

    expect(screen.getByText("PREVIOUSLY USED")).toBeInTheDocument();
    expect(screen.getByText("Existing Person")).toBeInTheDocument();
    expect(screen.getByText("New Chart")).toBeInTheDocument();
    expect(screen.getByText("Current Transits")).toBeInTheDocument();
  });

  it("does not render when closed", async () => {
    const { ChartContextPickerModal } = await import(
      "@/components/editor/ChartContextPickerModal"
    );

    render(
      <ChartContextPickerModal
        {...defaultProps}
        isOpen={false}
      />
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByText("PREVIOUSLY USED")).not.toBeInTheDocument();
    expect(screen.queryByText("Existing Person")).not.toBeInTheDocument();
  });

  it("quick-select calls onConfirm with existing context", async () => {
    mockFetchWithPeople();

    const { ChartContextPickerModal } = await import(
      "@/components/editor/ChartContextPickerModal"
    );

    render(
      <ChartContextPickerModal
        {...defaultProps}
        existingContexts={[mockPersonContext]}
      />
    );

    // The quick-select chip should show the person name
    const chip = screen.getByText("Sarah Chen");
    expect(chip).toBeInTheDocument();

    fireEvent.click(chip);
    expect(mockOnConfirm).toHaveBeenCalledWith(mockPersonContext);
  });

  it("person search filters results", async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve([{ id: "p2", name: "Emma Watson", birthDatetime: "1990-04-15T00:00:00Z" }]),
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const { ChartContextPickerModal } = await import(
      "@/components/editor/ChartContextPickerModal"
    );

    render(<ChartContextPickerModal {...defaultProps} />);

    const searchInput = screen.getByLabelText("Search people");
    expect(searchInput).toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: "Emma" } });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("search=Emma")
      );
    });

    await waitFor(() => {
      expect(screen.getByText("Emma Watson")).toBeInTheDocument();
    });
  });

  it("clicking person row calls onConfirm with ChartContextPerson", async () => {
    const mockPerson = { id: "p3", name: "Alice Smith", birthDatetime: "1992-07-14T00:00:00Z" };
    mockFetchWithPeople([mockPerson]);

    const { ChartContextPickerModal } = await import(
      "@/components/editor/ChartContextPickerModal"
    );

    render(<ChartContextPickerModal {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText("Alice Smith")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText("Alice Smith"));

    expect(mockOnConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        source: "person",
        personId: "p3",
        personName: "Alice Smith",
      })
    );
  });

  it("New Chart form validates required fields", async () => {
    mockFetchWithPeople();

    const { ChartContextPickerModal } = await import(
      "@/components/editor/ChartContextPickerModal"
    );

    render(<ChartContextPickerModal {...defaultProps} />);

    // Expand the New Chart section (accordion)
    const expandButton = screen.getByText("New Chart");
    fireEvent.click(expandButton);

    // "Use this chart" button should be disabled initially
    const buttons = screen.getAllByText("Use this chart");
    const useThisChartBtn = buttons.find(
      (b) => b.closest("button")?.disabled
    );
    expect(useThisChartBtn).toBeDefined();

    // Fill in required fields: name, date, lat, lng
    const labelInput = screen.getByPlaceholderText("e.g. Jane Smith");
    fireEvent.change(labelInput, { target: { value: "Jane relocated" } });

    const dateInputs = document.querySelectorAll('input[type="date"]');
    fireEvent.change(dateInputs[0], { target: { value: "1988-03-01" } });

    const numberInputs = document.querySelectorAll('input[type="number"]');
    // First two number inputs are lat/lng for new chart
    fireEvent.change(numberInputs[0], { target: { value: "49.28" } });
    fireEvent.change(numberInputs[1], { target: { value: "-123.12" } });

    // Button should now be enabled
    await waitFor(() => {
      const allButtons = document.querySelectorAll("button");
      const useBtn = Array.from(allButtons).find(
        (b) => b.textContent?.includes("Use this chart") && !b.disabled
      );
      expect(useBtn).toBeDefined();
    });
  });

  it("Current Transits with default location shows one-click row", async () => {
    mockFetchWithPeople();

    const { ChartContextPickerModal } = await import(
      "@/components/editor/ChartContextPickerModal"
    );

    render(
      <ChartContextPickerModal
        {...defaultProps}
        defaultTransitLat={51.5}
        defaultTransitLng={-0.12}
        defaultTransitName="London"
      />
    );

    // Open the Current Transits accordion section
    fireEvent.click(screen.getByText("Current Transits"));

    // Should show the one-click row with location name
    expect(screen.getByText("Snapshot of now at London")).toBeInTheDocument();
    expect(screen.getByText("Current transits")).toBeInTheDocument();

    // Click the transit row
    const transitRow = screen.getByText("Current transits").closest("div[role='button']");
    expect(transitRow).not.toBeNull();
    fireEvent.click(transitRow!);

    // Wait for async chart calculation to complete
    await waitFor(() => {
      expect(mockOnConfirm).toHaveBeenCalledWith(
        expect.objectContaining({
          source: "current_transits",
          locationLat: 51.5,
          locationLng: -0.12,
          locationName: "London",
        })
      );
    });
  });

  it("Current Transits without default shows expanded form", async () => {
    mockFetchWithPeople();

    const { ChartContextPickerModal } = await import(
      "@/components/editor/ChartContextPickerModal"
    );

    render(
      <ChartContextPickerModal
        {...defaultProps}
        defaultTransitLat={null}
        defaultTransitLng={null}
        defaultTransitName={null}
      />
    );

    // Open the Current Transits accordion section
    fireEvent.click(screen.getByText("Current Transits"));

    // Expanded form should show
    const locationInput = screen.getByPlaceholderText("City, Country");
    expect(locationInput).toBeInTheDocument();

    // "Use this chart" button should be disabled
    const buttons = document.querySelectorAll("button");
    const transitButton = Array.from(buttons).find(
      (b) => b.textContent === "Use this chart" && b.disabled
    );
    expect(transitButton).toBeDefined();

    // Fill in fields to enable the button
    fireEvent.change(screen.getByPlaceholderText("City, Country"), { target: { value: "Paris" } });
    const numberInputs = document.querySelectorAll('input[type="number"]');
    fireEvent.change(numberInputs[0], { target: { value: "48.86" } });
    fireEvent.change(numberInputs[1], { target: { value: "2.35" } });

    await waitFor(() => {
      const allButtons = document.querySelectorAll("button");
      const useBtn = Array.from(allButtons).find(
        (b) => b.textContent === "Use this chart" && !b.disabled
      );
      expect(useBtn).toBeDefined();
    });
  });

  it("Escape key calls onClose", async () => {
    mockFetchWithPeople();

    const { ChartContextPickerModal } = await import(
      "@/components/editor/ChartContextPickerModal"
    );

    render(<ChartContextPickerModal {...defaultProps} />);

    // The outer div should handle Escape
    const dialog = screen.getByRole("dialog");
    // Fire keydown on the outer container (parent of dialog)
    fireEvent.keyDown(dialog.parentElement!, { key: "Escape" });

    expect(mockOnClose).toHaveBeenCalled();
  });

  it("renders 'Choose a chart' heading with correct id", async () => {
    mockFetchWithPeople();

    const { ChartContextPickerModal } = await import(
      "@/components/editor/ChartContextPickerModal"
    );

    render(<ChartContextPickerModal {...defaultProps} />);

    const heading = screen.getByText("Choose a chart");
    expect(heading).toBeInTheDocument();
    expect(heading.id).toBe("chart-picker-title");
  });

  it("close button calls onClose", async () => {
    mockFetchWithPeople();

    const { ChartContextPickerModal } = await import(
      "@/components/editor/ChartContextPickerModal"
    );

    render(<ChartContextPickerModal {...defaultProps} />);

    const closeButton = screen.getByLabelText("Close chart picker");
    fireEvent.click(closeButton);
    expect(mockOnClose).toHaveBeenCalled();
  });

  it("previously used section not rendered when existingContexts is empty", async () => {
    mockFetchWithPeople();

    const { ChartContextPickerModal } = await import(
      "@/components/editor/ChartContextPickerModal"
    );

    render(<ChartContextPickerModal {...defaultProps} existingContexts={[]} />);

    expect(screen.queryByText("PREVIOUSLY USED")).not.toBeInTheDocument();
  });
});
