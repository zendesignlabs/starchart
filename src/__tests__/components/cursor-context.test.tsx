import { renderHook, act } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { ReactNode } from "react";

// DASH-02 — CursorContext public contract.
//
// Production paths under test (do NOT exist yet — Wave 0 RED):
//   - @/app/(app)/now/CursorContext  (CursorProvider, useCursor)
//
// These tests intentionally fail with "Failed to resolve import" until plan 11-08
// creates `src/app/(app)/now/CursorContext.tsx`. After that lands, every it()
// below describes the eventual green behavior contract.
//
// CursorContextValue shape (from RESEARCH §Pattern 4):
//   cursorUTC: string
//   isPlaying: boolean
//   tickSpeed: '1h' | '1d' | '1w'
//   step(direction: 1 | -1, unit: 'hour' | 'day' | 'week'): void
//   jumpTo(utc: string): void
//   resetToNow(): void
//   togglePlay(): void
//   setTickSpeed(s: '1h' | '1d' | '1w'): void
import { CursorProvider, useCursor } from "@/app/(app)/now/CursorContext";

function makeWrapper(initialTickSpeed: "1h" | "1d" | "1w" = "1d") {
  return ({ children }: { children: ReactNode }) => (
    <CursorProvider initialTickSpeed={initialTickSpeed}>{children}</CursorProvider>
  );
}

describe("CursorContext (DASH-02)", () => {
  it("step(1, 'hour') advances cursorUTC by exactly 1 hour", () => {
    const { result } = renderHook(() => useCursor(), { wrapper: makeWrapper() });
    const before = new Date(result.current.cursorUTC).getTime();
    act(() => result.current.step(1, "hour"));
    const after = new Date(result.current.cursorUTC).getTime();
    expect(after - before).toBe(60 * 60 * 1000);
  });

  it("step(-1, 'day') decrements cursorUTC by exactly 1 day", () => {
    const { result } = renderHook(() => useCursor(), { wrapper: makeWrapper() });
    const before = new Date(result.current.cursorUTC).getTime();
    act(() => result.current.step(-1, "day"));
    const after = new Date(result.current.cursorUTC).getTime();
    expect(before - after).toBe(24 * 60 * 60 * 1000);
  });

  it("step(1, 'week') advances by 7 days", () => {
    const { result } = renderHook(() => useCursor(), { wrapper: makeWrapper() });
    const before = new Date(result.current.cursorUTC).getTime();
    act(() => result.current.step(1, "week"));
    const after = new Date(result.current.cursorUTC).getTime();
    expect(after - before).toBe(7 * 24 * 60 * 60 * 1000);
  });

  it("jumpTo(iso) sets cursorUTC exactly", () => {
    const target = "2030-01-15T12:00:00.000Z";
    const { result } = renderHook(() => useCursor(), { wrapper: makeWrapper() });
    act(() => result.current.jumpTo(target));
    expect(result.current.cursorUTC).toBe(target);
  });

  it("resetToNow() sets cursorUTC within 1 second of new Date().toISOString()", () => {
    const { result } = renderHook(() => useCursor(), { wrapper: makeWrapper() });
    act(() => result.current.jumpTo("2000-01-01T00:00:00.000Z"));
    act(() => result.current.resetToNow());
    const cursorMs = new Date(result.current.cursorUTC).getTime();
    const nowMs = Date.now();
    expect(Math.abs(nowMs - cursorMs)).toBeLessThanOrEqual(1000);
  });

  it("togglePlay() flips isPlaying boolean", () => {
    const { result } = renderHook(() => useCursor(), { wrapper: makeWrapper() });
    expect(result.current.isPlaying).toBe(false);
    act(() => result.current.togglePlay());
    expect(result.current.isPlaying).toBe(true);
    act(() => result.current.togglePlay());
    expect(result.current.isPlaying).toBe(false);
  });

  it("setTickSpeed('1w') updates tickSpeed", () => {
    const { result } = renderHook(() => useCursor(), { wrapper: makeWrapper("1d") });
    expect(result.current.tickSpeed).toBe("1d");
    act(() => result.current.setTickSpeed("1w"));
    expect(result.current.tickSpeed).toBe("1w");
  });

  it("useCursor() outside provider throws 'must be used inside CursorProvider'", () => {
    // Mute React's console.error noise from the thrown render error.
    const originalError = console.error;
    console.error = () => {};
    try {
      expect(() => renderHook(() => useCursor())).toThrow(/must be used inside CursorProvider/);
    } finally {
      console.error = originalError;
    }
  });

  it("CursorContext.tsx source contains REVISIT THRESHOLD, '4 cards', and '1Hz' rationale comment", () => {
    // Static check — covers DASH-02 rationale-comment requirement and ROADMAP success criterion #4.
    // Will pass only after plan 11-08 writes the production file with the rationale block.
    const filePath = path.resolve(__dirname, "../../app/(app)/now/CursorContext.tsx");
    const source = readFileSync(filePath, "utf8");
    expect(source).toMatch(/REVISIT THRESHOLD|Revisit threshold/);
    expect(source).toContain("4 cards");
    expect(source).toContain("1Hz");
  });
});
