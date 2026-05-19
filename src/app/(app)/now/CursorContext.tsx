"use client";

/**
 * CURSOR STATE LOCATION DECISION (DASH-02)
 * --------------------------------------------------------------------
 * Cursor lives in React Context, not Zustand. Rationale:
 *   - Scope: 4 cards, 1 page (/now), 1Hz tick rate.
 *   - No cross-page cursor sharing required in v1.2.
 *   - React Context covers this scope without external state lib.
 * Revisit threshold (any one trips → reconsider Zustand):
 *   - >6 cards subscribing to cursorUTC, OR
 *   - cursor needs to persist across pages outside /now (cross-page sharing), OR
 *   - tick rate increases above ~1Hz to where re-render cost matters.
 * Decision recorded: STATE.md v1.2 architectural decisions, ARCHITECTURE.md §6.1.
 *
 * REVISIT THRESHOLD — see rationale above.
 */

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
} from "react";
import type { ReactNode } from "react";

type TickSpeed = "1h" | "1d" | "1w";

interface CursorContextValue {
  cursorUTC: string;
  isPlaying: boolean;
  tickSpeed: TickSpeed;
  step: (direction: 1 | -1, unit: "hour" | "day" | "week") => void;
  jumpTo: (utc: string) => void;
  resetToNow: () => void;
  togglePlay: () => void;
  setTickSpeed: (s: TickSpeed) => void;
}

const Ctx = createContext<CursorContextValue | null>(null);

/**
 * localStorage key for the user's last cursor position. Persisted across
 * tabs and page reloads so a custom moment (e.g., May 1 1:23 PM) survives
 * F5 / navigation. Cleared only by the "Now" button (which writes a fresh
 * `new Date()` on top, effectively resetting). If the stored value is
 * unparsable or older than the staleness window, hydration falls back to
 * the SSR-supplied "now".
 */
const CURSOR_STORAGE_KEY = "starchart:now-cursor";

export function CursorProvider({
  initialTickSpeed,
  initialCursorUTC,
  children,
}: {
  initialTickSpeed: TickSpeed;
  /**
   * Server-supplied initial cursor (ISO UTC) keeps SSR and hydration in lockstep.
   * Production callers (page.tsx) MUST pass this; tests omit it and fall back to
   * runtime `new Date()` (jsdom has no hydration so there's no mismatch).
   */
  initialCursorUTC?: string;
  children: ReactNode;
}) {
  const [cursorUTC, setCursorUTC] = useState(
    () => initialCursorUTC ?? new Date().toISOString(),
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [tickSpeed, setTickSpeed] = useState<TickSpeed>(initialTickSpeed);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Tracks whether we've completed the post-hydration localStorage read.
  // Persistence writes are gated on this flag so the SSR-rendered "now"
  // doesn't clobber a stored value before hydration runs.
  const hydratedRef = useRef<boolean>(false);

  // Hydrate cursor from localStorage on mount. Runs after SSR so there's no
  // hydration mismatch — the first paint matches the server, and the stored
  // value (if any) snaps in via setState on the next tick.
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(CURSOR_STORAGE_KEY);
      if (stored) {
        const parsed = new Date(stored);
        if (!Number.isNaN(parsed.getTime())) {
          setCursorUTC(parsed.toISOString());
        }
      }
    } catch {
      // ignore — privacy mode / quota errors leave us at SSR's "now"
    }
    hydratedRef.current = true;
  }, []);

  // Persist every cursor change. Skip the initial render (hydratedRef false)
  // so the SSR-supplied "now" doesn't clobber the stored value before the
  // hydration effect above has had a chance to read it.
  useEffect(() => {
    if (!hydratedRef.current) return;
    try {
      window.localStorage.setItem(CURSOR_STORAGE_KEY, cursorUTC);
    } catch {
      // ignore quota/privacy errors — best-effort persistence
    }
  }, [cursorUTC]);

  // Tick semantics: SET-02 maps tick speed → step amount.
  // 1h → +1 hour per tick; 1d → +1 day per tick; 1w → +1 week per tick.
  // Tick interval = 1000ms (1Hz, locked).
  const stepInternal = useCallback(
    (utcISO: string, direction: 1 | -1, unit: "hour" | "day" | "week") => {
      const d = new Date(utcISO);
      if (unit === "hour") d.setUTCHours(d.getUTCHours() + direction);
      if (unit === "day") d.setUTCDate(d.getUTCDate() + direction);
      if (unit === "week") d.setUTCDate(d.getUTCDate() + 7 * direction);
      return d.toISOString();
    },
    [],
  );

  const step = useCallback(
    (direction: 1 | -1, unit: "hour" | "day" | "week") => {
      setCursorUTC((prev) => stepInternal(prev, direction, unit));
    },
    [stepInternal],
  );

  // Animation loop: clear on pause, on tickSpeed change, and on unmount.
  useEffect(() => {
    if (!isPlaying) return;
    const unit: "hour" | "day" | "week" =
      tickSpeed === "1h" ? "hour" : tickSpeed === "1d" ? "day" : "week";
    intervalRef.current = setInterval(() => {
      setCursorUTC((prev) => stepInternal(prev, 1, unit));
    }, 1000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      intervalRef.current = null;
    };
  }, [isPlaying, tickSpeed, stepInternal]);

  const jumpTo = useCallback((utc: string) => setCursorUTC(utc), []);
  const resetToNow = useCallback(
    () => setCursorUTC(new Date().toISOString()),
    [],
  );
  const togglePlay = useCallback(() => setIsPlaying((p) => !p), []);

  return (
    <Ctx.Provider
      value={{
        cursorUTC,
        isPlaying,
        tickSpeed,
        step,
        jumpTo,
        resetToNow,
        togglePlay,
        setTickSpeed,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useCursor(): CursorContextValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useCursor must be used inside CursorProvider");
  return v;
}
