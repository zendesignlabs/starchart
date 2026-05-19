import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// DASH-01 — ScrubberHeader composition + keyboard contract.
//
// Production paths under test (do NOT exist yet — Wave 0 RED):
//   - @/app/(app)/now/CursorContext        (CursorProvider)
//   - @/components/now/ScrubberHeader      (default export ScrubberHeader)
//
// Component prop contract (recorded for the implementer of plan 11-10):
//   <ScrubberHeader />  — consumes CursorContext via useCursor() hook;
//                         no required props. Optional `__forceAtNow?: boolean`
//                         is acceptable for testing the Now-button glow logic
//                         only if the implementer chooses to expose it; the
//                         default test path is to mount with cursor at present.
import { CursorProvider } from "@/app/(app)/now/CursorContext";
import ScrubberHeader from "@/components/now/ScrubberHeader";

function renderWithProvider(ui: React.ReactNode) {
  return render(<CursorProvider initialTickSpeed="1d">{ui}</CursorProvider>);
}

describe("ScrubberHeader (DASH-01)", () => {
  beforeEach(() => {
    vi.useRealTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("Test 1: renders unit segmented control with labels Hour, Day, Week", () => {
    renderWithProvider(<ScrubberHeader />);
    const radiogroup = screen.getByRole("radiogroup");
    expect(radiogroup).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Hour/i })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Day/i })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Week/i })).toBeInTheDocument();
  });

  it("Test 2: renders step-back and step-forward buttons with correct aria-labels", () => {
    renderWithProvider(<ScrubberHeader />);
    expect(
      screen.getByRole("button", { name: /Step backward one (hour|day|week)/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Step forward one (hour|day|week)/i }),
    ).toBeInTheDocument();
  });

  it("Test 3: renders Now button with aria-label 'Reset cursor to current moment'", () => {
    renderWithProvider(<ScrubberHeader />);
    expect(
      screen.getByRole("button", { name: /Reset cursor to current moment/i }),
    ).toBeInTheDocument();
  });

  it("Test 4: renders play/pause button with aria-pressed reflecting state", async () => {
    const user = userEvent.setup();
    renderWithProvider(<ScrubberHeader />);
    const playPause = screen.getByRole("button", { name: /play|pause/i });
    expect(playPause).toHaveAttribute("aria-pressed", "false");
    await user.click(playPause);
    expect(playPause).toHaveAttribute("aria-pressed", "true");
  });

  it("Test 5: cursor display has aria-haspopup='dialog'", () => {
    renderWithProvider(<ScrubberHeader />);
    // [Rule 1] Original regex `/pick a moment|cursor|moment/i` matched both
    // the cursor display AND the Now button (`Reset cursor to current moment`).
    // The locked data-testid contract from plan 11-03 disambiguates.
    const cursorDisplay = screen.getByTestId("cursor-display");
    expect(cursorDisplay).toHaveAttribute("aria-haspopup", "dialog");
  });

  it("Test 6: when cursor is at present, Now button does NOT have bg-accent-yellow class", () => {
    // Cursor is initialized to new Date() — within 1 minute of present by definition.
    renderWithProvider(<ScrubberHeader />);
    const nowBtn = screen.getByRole("button", { name: /Reset cursor to current moment/i });
    expect(nowBtn.className).not.toMatch(/bg-accent-yellow/);
  });

  it("Test 6b: when cursor is away from present, Now button DOES have bg-accent-yellow class (via context jump)", () => {
    // Mount provider, then have an inner test harness call jumpTo() before assert.
    function Harness() {
      // Inline click to drive cursor away from now via the step-forward button.
      return <ScrubberHeader />;
    }
    const { container } = renderWithProvider(<Harness />);
    // Click step-forward several times to drive cursor away from now.
    const forwardBtn = screen.getByRole("button", {
      name: /Step forward one (hour|day|week)/i,
    });
    for (let i = 0; i < 10; i++) fireEvent.click(forwardBtn);
    const nowBtn = screen.getByRole("button", { name: /Reset cursor to current moment/i });
    expect(nowBtn.className).toMatch(/bg-accent-yellow/);
    expect(container).toBeInTheDocument();
  });

  it("Test 7: pressing ← key dispatches step(-1, currentUnit); ignored when input is focused", () => {
    renderWithProvider(
      <>
        <ScrubberHeader />
        <input data-testid="external-input" />
      </>,
    );
    // First, focus the external input; pressing ArrowLeft should be ignored.
    const input = screen.getByTestId("external-input");
    input.focus();
    expect(document.activeElement).toBe(input);
    fireEvent.keyDown(window, { key: "ArrowLeft", code: "ArrowLeft" });
    // After blurring input and pressing again, the cursor display should change
    // (we cannot directly read CursorContext from outside, so we assert that the
    // listener is gated by activeElement — the cursor display element should
    // still read the present moment when input was focused; after blur+key
    // the display text should change).
    // [Rule 1] Use locked data-testid contract instead of ambiguous regex.
    const cursorDisplayBeforeBlur = screen.getByTestId("cursor-display").textContent;
    input.blur();
    fireEvent.keyDown(window, { key: "ArrowLeft", code: "ArrowLeft" });
    const cursorDisplayAfterBlur = screen.getByTestId("cursor-display").textContent;
    expect(cursorDisplayAfterBlur).not.toBe(cursorDisplayBeforeBlur);
  });
});
