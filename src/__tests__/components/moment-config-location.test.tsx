import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MomentConfigPopover } from "@/components/editor/extensions/macros/MomentConfigPopover";

vi.mock("@/lib/geocode", () => ({
  geocode: vi.fn(),
}));

import { geocode } from "@/lib/geocode";

describe("MomentConfigPopover — custom location", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("hides custom location input when practice location is in use", () => {
    render(
      <MomentConfigPopover
        open
        macro="transits"
        defaultOrb={1}
        defaultMinorAspects={false}
        defaultLocation={{ lat: 33.75, lng: -84.39, name: "Atlanta, Georgia" }}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
      />
    );
    expect(
      screen.getByLabelText(/Use practice location/i)
    ).toBeChecked();
    expect(
      screen.queryByPlaceholderText(/Mexico City/i)
    ).not.toBeInTheDocument();
  });

  it("reveals custom location input when practice toggle is unchecked", async () => {
    const user = userEvent.setup();
    render(
      <MomentConfigPopover
        open
        macro="transits"
        defaultOrb={1}
        defaultMinorAspects={false}
        defaultLocation={{ lat: 33.75, lng: -84.39, name: "Atlanta, Georgia" }}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    await user.click(screen.getByLabelText(/Use practice location/i));
    expect(screen.getByPlaceholderText(/Mexico City/i)).toBeInTheDocument();
  });

  it("geocodes a custom location and submits its lat/lng/name", async () => {
    const user = userEvent.setup();
    (geocode as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      lat: 19.4326,
      lng: -99.1332,
    });

    const onSubmit = vi.fn();
    render(
      <MomentConfigPopover
        open
        macro="transits"
        defaultOrb={1}
        defaultMinorAspects={false}
        defaultLocation={{ lat: 33.75, lng: -84.39, name: "Atlanta, Georgia" }}
        onSubmit={onSubmit}
        onCancel={vi.fn()}
      />
    );

    await user.click(screen.getByLabelText(/Use practice location/i));
    const input = screen.getByPlaceholderText(/Mexico City/i);
    await user.type(input, "Mexico City");
    await user.click(screen.getByRole("button", { name: /Find/i }));

    await waitFor(() => {
      expect(screen.getByText(/Mexico City/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /^Insert$/i }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        location: { lat: 19.4326, lng: -99.1332, name: "Mexico City" },
      })
    );
  });

  it("submits null location when practice toggle is off and no custom location is resolved", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(
      <MomentConfigPopover
        open
        macro="transits"
        defaultOrb={1}
        defaultMinorAspects={false}
        defaultLocation={{ lat: 33.75, lng: -84.39, name: "Atlanta, Georgia" }}
        onSubmit={onSubmit}
        onCancel={vi.fn()}
      />
    );

    await user.click(screen.getByLabelText(/Use practice location/i));
    await user.click(screen.getByRole("button", { name: /^Insert$/i }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ location: null })
    );
  });

  it("shows custom location input when there is no practice location at all", () => {
    render(
      <MomentConfigPopover
        open
        macro="transits"
        defaultOrb={1}
        defaultMinorAspects={false}
        defaultLocation={null}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
      />
    );
    expect(screen.queryByLabelText(/Use practice location/i)).not.toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Mexico City/i)).toBeInTheDocument();
  });

  it("shows a 'not found' message when geocode returns null", async () => {
    const user = userEvent.setup();
    (geocode as ReturnType<typeof vi.fn>).mockResolvedValueOnce(null);
    render(
      <MomentConfigPopover
        open
        macro="transits"
        defaultOrb={1}
        defaultMinorAspects={false}
        defaultLocation={null}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    const input = screen.getByPlaceholderText(/Mexico City/i);
    await user.type(input, "Nowhereville");
    await user.click(screen.getByRole("button", { name: /Find/i }));

    await waitFor(() => {
      expect(screen.getByText(/Location not found/i)).toBeInTheDocument();
    });
  });
});

// Reference to avoid unused warning for `act` in some test setups
void act;
void fireEvent;
