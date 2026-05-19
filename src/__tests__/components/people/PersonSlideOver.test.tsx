import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { vi, describe, it, expect, beforeEach } from "vitest";
import PersonSlideOver from "@/components/people/PersonSlideOver";

// Mock geocode
vi.mock("@/lib/geocode", () => ({
  geocode: vi.fn().mockResolvedValue({ lat: 51.5074, lng: -0.1278 }),
}));

import { geocode } from "@/lib/geocode";

describe("PersonSlideOver", () => {
  const mockOnSuccess = vi.fn();
  const mockOnOpenChange = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders all required fields in create mode", () => {
    render(
      <PersonSlideOver
        open={true}
        onOpenChange={mockOnOpenChange}
        onSuccess={mockOnSuccess}
      />
    );

    expect(screen.getByLabelText(/name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/birth date/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^birth time$/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/birth location/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/birth latitude/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/birth longitude/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/notes/i)).toBeInTheDocument();
  });

  it("calls geocode exactly once on birth location blur, not on change", async () => {
    render(
      <PersonSlideOver
        open={true}
        onOpenChange={mockOnOpenChange}
        onSuccess={mockOnSuccess}
      />
    );

    const locationInput = screen.getByLabelText(/birth location/i);

    // Typing should NOT call geocode
    fireEvent.change(locationInput, { target: { value: "London" } });
    fireEvent.change(locationInput, { target: { value: "London, UK" } });
    expect(geocode).not.toHaveBeenCalled();

    // Blurring should call geocode exactly once
    fireEvent.blur(locationInput);
    await waitFor(() => {
      expect(geocode).toHaveBeenCalledTimes(1);
      expect(geocode).toHaveBeenCalledWith("London, UK");
    });
  });

  it("does not call geocode on second blur if value unchanged", async () => {
    render(
      <PersonSlideOver
        open={true}
        onOpenChange={mockOnOpenChange}
        onSuccess={mockOnSuccess}
      />
    );

    const locationInput = screen.getByLabelText(/birth location/i);
    fireEvent.change(locationInput, { target: { value: "Paris" } });
    fireEvent.blur(locationInput);

    await waitFor(() => expect(geocode).toHaveBeenCalledTimes(1));

    // Blur again without change
    fireEvent.blur(locationInput);
    await waitFor(() => expect(geocode).toHaveBeenCalledTimes(1));
  });

  it("renders data-testid on Sheet content root", () => {
    render(
      <PersonSlideOver
        open={true}
        onOpenChange={mockOnOpenChange}
        onSuccess={mockOnSuccess}
      />
    );

    expect(screen.getByTestId("person-slide-over")).toBeInTheDocument();
  });

  it("populates lat/lng inputs after geocode resolves on blur", async () => {
    render(
      <PersonSlideOver
        open={true}
        onOpenChange={mockOnOpenChange}
        onSuccess={mockOnSuccess}
      />
    );

    const locationInput = screen.getByLabelText(/birth location/i);
    fireEvent.change(locationInput, { target: { value: "London, UK" } });
    fireEvent.blur(locationInput);

    await waitFor(() => {
      const latInput = screen.getByLabelText(/birth latitude/i) as HTMLInputElement;
      const lngInput = screen.getByLabelText(/birth longitude/i) as HTMLInputElement;
      expect(latInput.value).toBe("51.5074");
      expect(lngInput.value).toBe("-0.1278");
    });
  });
});
