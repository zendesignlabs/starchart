import { render } from "@testing-library/react";
import { describe, it, expect } from "vitest";

// DASH-07 — ReservedPersonalSlot returns null (no DOM emitted).
//
// Production paths under test (do NOT exist yet — Wave 0 RED):
//   - @/components/now/ReservedPersonalSlot
//
// Locked design (RESEARCH §Pattern 6 + UI-SPEC §Reserved personal slot):
//   - Component returns null literally — no wrapping div, no placeholder, no min-height.
//   - Parent grid still allocates the named area `personal`; row collapses to zero height.
//   - v2 PERSONAL-01 will fill this slot without restructuring the grid.
import { ReservedPersonalSlot } from "@/components/now/ReservedPersonalSlot";

describe("ReservedPersonalSlot (DASH-07)", () => {
  it("renders nothing — container.firstChild is null", () => {
    const { container } = render(<ReservedPersonalSlot />);
    expect(container.firstChild).toBe(null);
  });

  it("does not emit a wrapper div with a grid-area inline style", () => {
    const { container } = render(<ReservedPersonalSlot />);
    // No div, no element of any kind.
    expect(container.querySelectorAll("*").length).toBe(0);
  });

  it("does not render any placeholder text", () => {
    const { container } = render(<ReservedPersonalSlot />);
    expect(container.textContent).toBe("");
  });
});
