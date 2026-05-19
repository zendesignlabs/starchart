import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// SET-04 — RED component contract for DefaultsForm (Settings).
//
// Production paths under test (DefaultsForm exists; the new section + label
// rename do NOT exist yet — Wave 0 RED for plan 09-10):
//   - @/components/settings/DefaultsForm
//
// Asserts:
//   - "PRACTICE LOCATION" heading (renamed from "DEFAULT TRANSIT LOCATION")
//   - "DASHBOARD DEFAULTS" section (new)
//   - default orb number input (step="0.25")
//   - animation tick speed segmented control (Hour/Day/Week radios)
//   - show minor aspects checkbox
//   - PATCH submit body includes "defaultOrb"

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock("@/lib/geocode", () => ({
  geocode: vi.fn().mockResolvedValue(null),
}));

const fetchMock = vi.fn();
global.fetch = fetchMock as unknown as typeof fetch;

import DefaultsForm from "@/components/settings/DefaultsForm";

// Base profile fixture — covers the existing fields plus the 4 Phase 9
// additions (defaultOrb / animationTickSpeed / defaultMinorAspects /
// dashboardPreferences). All initially null per the migration's
// nullable-by-default policy (RESEARCH §"Pattern 7: Prisma Migration").
const baseProfile = {
  id: "p1",
  name: "",
  practiceName: "",
  website: "",
  signatureText: "",
  defaultMapStyle: "mapbox://styles/mapbox/dark-v11",
  pdfPageSize: "A4",
  defaultTransitLat: null,
  defaultTransitLng: null,
  defaultTransitName: null,
  defaultOrb: null,
  animationTickSpeed: null,
  defaultMinorAspects: null,
  dashboardPreferences: null,
  createdAt: "2026-01-01",
  updatedAt: "2026-01-01",
} as const;

describe("DefaultsForm (SET-04)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ profile: { ...baseProfile, defaultOrb: 2.5 } }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
  });

  it("renders PRACTICE LOCATION heading (renamed from DEFAULT TRANSIT LOCATION)", () => {
    render(<DefaultsForm initialProfile={baseProfile as never} />);
    expect(
      screen.getByRole("heading", { name: /practice location/i }),
    ).toBeInTheDocument();
  });

  it("renders DASHBOARD DEFAULTS section heading", () => {
    render(<DefaultsForm initialProfile={baseProfile as never} />);
    expect(
      screen.getByRole("heading", { name: /dashboard defaults/i }),
    ).toBeInTheDocument();
  });

  it("renders default orb number input with step=0.25", () => {
    render(<DefaultsForm initialProfile={baseProfile as never} />);
    const orbInput = screen.getByLabelText(/default orb/i) as HTMLInputElement;
    expect(orbInput.type).toBe("number");
    expect(orbInput.step).toBe("0.25");
  });

  it("renders animation tick speed segmented control (Hour/Day/Week radios)", () => {
    render(<DefaultsForm initialProfile={baseProfile as never} />);
    expect(
      screen.getByRole("radio", { name: /hour|step by hour/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("radio", { name: /day|step by day/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("radio", { name: /week|step by week/i }),
    ).toBeInTheDocument();
  });

  it("renders show minor aspects checkbox", () => {
    render(<DefaultsForm initialProfile={baseProfile as never} />);
    expect(screen.getByLabelText(/show minor aspects/i)).toBeInTheDocument();
  });

  it("save submits PATCH with defaultOrb in body", async () => {
    render(<DefaultsForm initialProfile={baseProfile as never} />);
    const user = userEvent.setup();
    const orbInput = screen.getByLabelText(/default orb/i) as HTMLInputElement;
    await user.clear(orbInput);
    await user.type(orbInput, "2.5");
    await user.click(screen.getByRole("button", { name: /save/i }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(String(init.method ?? "")).toBe("PATCH");
    const body = String(init.body ?? "");
    expect(body).toContain('"defaultOrb"');
  });
});
