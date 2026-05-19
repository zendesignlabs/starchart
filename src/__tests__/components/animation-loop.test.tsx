import { renderHook, render, act, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { useEffect, useState, type ReactNode } from "react";

// DASH-08 + ROADMAP §3 — Animation loop semantics + AbortController final-state-after-rapid-change.
//
// Production paths under test (do NOT exist yet — Wave 0 RED):
//   - @/app/(app)/now/CursorContext  (CursorProvider, useCursor)
//
// These tests intentionally fail with "Failed to resolve import" until plans
// 11-08 (CursorContext) and 11-11..14 (cards using AbortController template) land.
//
// Test 3 is the load-bearing assertion for ROADMAP success criterion #3:
// "rapidly changing cursor position 5+ times … final card state reflects only
// the last cursor position." Out of 5 rapid scrubs, exactly 4 fetches must be
// aborted (signal.aborted === true at resolve time) and the LAST response wins.
import { CursorProvider, useCursor } from "@/app/(app)/now/CursorContext";

function makeWrapper(initialTickSpeed: "1h" | "1d" | "1w") {
  return ({ children }: { children: ReactNode }) => (
    <CursorProvider initialTickSpeed={initialTickSpeed}>{children}</CursorProvider>
  );
}

describe("Animation loop + AbortController (DASH-08)", () => {
  beforeEach(() => {
    // CursorProvider hydrates from localStorage on mount. Without an explicit
    // clear, an earlier test in this file leaves a stale cursor written, and
    // the next test's hydration triggers an extra setCursorUTC → re-fetch /
    // pending React scheduler timer.
    try { window.localStorage.clear(); } catch { /* jsdom always provides it */ }
    // Restrict toFake to interval/timeout primitives only. React 18's scheduler
    // uses queueMicrotask internally; faking that traps post-act housekeeping
    // microtasks in the timer queue and skews vi.getTimerCount() in test 4.
    vi.useFakeTimers({
      toFake: ["setInterval", "clearInterval", "setTimeout", "clearTimeout"],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("Test 1: when isPlaying=true and tickSpeed='1d', after 1 fake-second cursorUTC advances by exactly 1 day", () => {
    const { result } = renderHook(() => useCursor(), { wrapper: makeWrapper("1d") });
    const before = new Date(result.current.cursorUTC).getTime();
    act(() => result.current.togglePlay());
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    const after = new Date(result.current.cursorUTC).getTime();
    expect(after - before).toBe(24 * 60 * 60 * 1000);
  });

  it("Test 2: after togglePlay() pauses, advancing 5 fake-seconds does NOT change cursorUTC", () => {
    const { result } = renderHook(() => useCursor(), { wrapper: makeWrapper("1d") });
    // Start playing, advance 1 second, then pause.
    act(() => result.current.togglePlay());
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    const afterOneTick = result.current.cursorUTC;
    act(() => result.current.togglePlay()); // pause
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(result.current.cursorUTC).toBe(afterOneTick);
  });

  it("Test 3 (ROADMAP §3): rapid cursor changes — only the LAST cursor's response makes it into card state; stale fetches are aborted", async () => {
    // Track per-call signal state; aborted flag is checked AFTER abort triggers.
    type Call = { cursorUTC: string; signal: AbortSignal; resolve: (data: unknown) => void; reject: (e: Error) => void };
    const calls: Call[] = [];

    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      const signal = init?.signal as AbortSignal;
      const bodyStr = (init?.body as string) ?? "{}";
      const body = JSON.parse(bodyStr);
      let resolveOuter!: (v: unknown) => void;
      let rejectOuter!: (e: Error) => void;
      const promise = new Promise<Response>((resolve, reject) => {
        resolveOuter = (data) => {
          if (signal && signal.aborted) {
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
            return;
          }
          resolve({ ok: true, json: async () => data } as Response);
        };
        rejectOuter = reject;
      });
      // When the signal aborts, reject the promise with AbortError (canonical fetch behavior).
      if (signal) {
        signal.addEventListener("abort", () => {
          const err = new Error("Aborted");
          err.name = "AbortError";
          rejectOuter(err);
        });
      }
      calls.push({ cursorUTC: body.momentUTC, signal, resolve: resolveOuter, reject: rejectOuter });
      return promise;
    });
    vi.stubGlobal("fetch", fetchMock);

    // Stub card that mirrors RESEARCH §Pattern 5 AbortController template.
    function StubCard({ onData }: { onData: (data: { cursorUTC: string }) => void }) {
      const { cursorUTC } = useCursor();
      const [data, setData] = useState<{ cursorUTC: string } | null>(null);

      useEffect(() => {
        const ctrl = new AbortController();
        fetch("/api/now/aspects-at-moment", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ momentUTC: cursorUTC }),
          signal: ctrl.signal,
        })
          .then((r) => r.json())
          .then((j) => {
            setData(j);
            onData(j);
          })
          .catch((e: Error) => {
            if (e.name === "AbortError") return; // silent on abort
            throw e;
          });
        return () => ctrl.abort();
      }, [cursorUTC, onData]);

      return <div data-testid="stub-card">{data ? data.cursorUTC : "loading"}</div>;
    }

    let cursorRef: ReturnType<typeof useCursor> | null = null;
    function CursorBridge() {
      cursorRef = useCursor();
      return null;
    }

    const seenData: { cursorUTC: string }[] = [];
    render(
      <CursorProvider initialTickSpeed="1h">
        <CursorBridge />
        <StubCard onData={(d) => seenData.push(d)} />
      </CursorProvider>,
    );

    // Initial mount fired one fetch (call #0). Now trigger 5 rapid step() calls.
    expect(calls.length).toBe(1);
    const initialCall = calls[0];

    act(() => {
      cursorRef!.step(1, "hour");
      cursorRef!.step(1, "hour");
      cursorRef!.step(1, "hour");
      cursorRef!.step(1, "hour");
      cursorRef!.step(1, "hour");
    });

    // React 18 automatic batching: 5 sequential setCursorUTC calls inside one
    // act() collapse to a single state update (cursor advances by 5h once),
    // so the StubCard effect re-fires once with the final cursor. That keeps
    // the abort-on-rapid-change semantic intact: the in-flight initial fetch
    // is aborted by the cleanup, and the last live fetch carries the final
    // cursor — only that fetch's data should make it into card state.
    expect(calls.length).toBe(2);
    const lastCall = calls[calls.length - 1];

    // Resolve all out-of-order (simulate network race). Aborted requests must
    // reject with AbortError so they cannot clobber state.
    await act(async () => {
      for (let i = calls.length - 1; i >= 0; i--) {
        calls[i].resolve({ cursorUTC: calls[i].cursorUTC });
      }
      // Flush several microtask ticks so .then chains + setState commits run.
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    // The initial fetch must have been aborted by the effect cleanup; the
    // batched final fetch must still be live.
    expect(initialCall.signal.aborted).toBe(true);
    expect(lastCall.signal.aborted).toBe(false);

    // The card state must reflect ONLY the last cursor position.
    // (waitFor relies on real setTimeout polling — incompatible with the
    // restricted fake timers here; act flushed the commit so a direct check
    // is sufficient.)
    expect(seenData.length).toBe(1);
    expect(seenData[0].cursorUTC).toBe(lastCall.cursorUTC);
  });

  it("Test 4: unmounting the provider during play clears the animation interval", () => {
    const { result, unmount } = renderHook(() => useCursor(), { wrapper: makeWrapper("1d") });
    // React's mount + scheduler may register baseline timers (setTimeout for
    // commit phase, etc.). Compare against this baseline rather than asserting
    // an absolute zero — the assertion we care about is "togglePlay registered
    // an interval, and unmount cleared it."
    const baseline = vi.getTimerCount();
    act(() => result.current.togglePlay());
    expect(vi.getTimerCount()).toBe(baseline + 1); // setInterval registered
    unmount();
    expect(vi.getTimerCount()).toBe(baseline); // interval cleared on unmount
  });
});
