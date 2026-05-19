"use client";

/**
 * LunationCycleCard (DASH-04)
 *
 * Renders three rows — Last new moon / Next full moon / Next new moon — each
 * with timestamp + sign + degree, plus a horizontal cycle indicator showing
 * the cursor's offset within the current lunation cycle (0% = last new,
 * 100% = next new).
 *
 * Two modes (single component, hooks-rules-safe via early-return fork):
 *
 *   1. Controlled (test mode) — caller passes any of `data | isStale | error`:
 *        <LunationCycleCard data={fixture} isStale={false} error={null} />
 *      Component renders the presentational view directly. No hook calls,
 *      no fetch. This is what the lunation-cycle-card.test.tsx contract uses.
 *
 *   2. Self-fetching (production mode) — caller passes no props:
 *        <LunationCycleCard />
 *      Component subscribes to `cursorUTC` via useCursor() and refetches
 *      `/api/now/lunation?cursor=...` on every cursor change using the locked
 *      AbortController template (RESEARCH §Pattern 5 — IDENTICAL across all
 *      4 cards on /now). On AbortError: silent. On other error: CardError +
 *      Retry. On cold load: CardSkeleton. During in-flight refetch: 70%
 *      stale-fade via CardShell `isStale`.
 *
 * The two modes are forked at the TOP-LEVEL component boundary
 * (LunationCycleCard), so the controlled path NEVER renders the hook-using
 * subtree (LunationCycleCardSelfFetching). This satisfies hooks rules
 * because the conditional fork happens before any hook calls in the
 * controlled-mode component (which calls zero hooks).
 *
 * Display-only: no body click handlers; gear-slot stub (`data-testid=
 * "lunation-cycle-gear-slot"`) reserved for plan 11-15.
 */

import { useEffect, useState, useCallback } from "react";
import { Circle, CircleDashed } from "lucide-react";
import { DateTime } from "luxon";
import { useCursor } from "@/app/(app)/now/CursorContext";
import { CardShell } from "@/components/now/CardShell";
import { CardSkeleton } from "@/components/now/CardSkeleton";
import { CardError } from "@/components/now/CardError";
import { CardSettingsButton } from "@/components/now/CardSettingsButton";
import { useDashboardPrefs } from "@/app/(app)/now/DashboardPreferencesContext";

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Lunation API response shape (mirrors /api/now/lunation Phase 9 proxy).
 *
 * The Phase 9 proxy exposes per-row metadata as `{ utc, sign, degree, label }`
 * — `label` is a pre-formatted human-readable timestamp from the server (ISO
 * → user-tz string). When the server label is absent, the client formats
 * from `utc` via luxon (DateTime.fromISO(utc).setZone(localZone)).
 *
 * `cyclePercent` is 0..100 (cursor offset within the current cycle).
 */
export type LunationData = {
  lastNew: { utc: string; sign: string; degree: number; label?: string };
  nextFull: { utc: string; sign: string; degree: number; label?: string };
  nextNew: { utc: string; sign: string; degree: number; label?: string };
  cyclePercent: number;
  /**
   * Current moon phase, derived from sun-moon longitude diff via the canonical
   * 8-bucket classification in src/lib/astronomy.ts. Single source of truth —
   * agrees with SkyNowCard's moon.phaseIndex for the same cursor.
   */
  currentPhase?: { index: number; name: string; glyph: string };
};

type Props = {
  /** Controlled-mode: when provided (even null), skip self-fetching. */
  data?: LunationData | null;
  /** Controlled-mode: stale flag passed to CardShell. */
  isStale?: boolean;
  /** Controlled-mode: error to render via CardError. */
  error?: Error | null;
};

export function LunationCycleCard(props: Props = {}) {
  const { prefs } = useDashboardPrefs();
  if ((prefs.hidden ?? []).includes("lunation-cycle")) return null;

  const isControlled =
    "data" in props || "isStale" in props || "error" in props;

  if (isControlled) {
    return (
      <LunationCycleCardView
        data={props.data ?? null}
        isStale={props.isStale ?? false}
        error={props.error ?? null}
        // No retry in controlled mode — caller owns reload.
        onRetry={() => {}}
      />
    );
  }

  return <LunationCycleCardSelfFetching />;
}

// ---------------------------------------------------------------------------
// Self-fetching wrapper (production mode)
// ---------------------------------------------------------------------------

function LunationCycleCardSelfFetching() {
  const { cursorUTC, jumpTo } = useCursor();
  const [data, setData] = useState<LunationData | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [isStale, setIsStale] = useState<boolean>(false);
  const [refetchKey, setRefetchKey] = useState<number>(0);

  // AbortController template — locked verbatim from RESEARCH §Pattern 5.
  // Identical across all 4 /now cards (SkyNowCard, LunationCycleCard,
  // ActiveAspectsCard, UpcomingMarkersCard). Only the URL differs.
  useEffect(() => {
    const ctrl = new AbortController();
    setIsStale(true);
    setError(null);
    fetch(`/api/now/lunation?cursor=${encodeURIComponent(cursorUTC)}`, {
      signal: ctrl.signal,
    })
      .then((r) => {
        if (!r.ok) throw new Error(`${r.status}`);
        return r.json();
      })
      .then((j: LunationData) => {
        setData(j);
        setIsStale(false);
      })
      .catch((e: Error) => {
        if (e.name === "AbortError") return; // silent on abort
        setError(e);
        setIsStale(false);
      });
    return () => ctrl.abort();
  }, [cursorUTC, refetchKey]);

  const refetch = useCallback(() => {
    setRefetchKey((k) => k + 1);
  }, []);

  return (
    <LunationCycleCardView
      data={data}
      isStale={isStale}
      error={error}
      onRetry={refetch}
      onJump={jumpTo}
    />
  );
}

// ---------------------------------------------------------------------------
// Presentational view (used by both controlled + self-fetching modes)
// ---------------------------------------------------------------------------

type ViewProps = {
  data: LunationData | null;
  isStale: boolean;
  error: Error | null;
  onRetry: () => void;
  /** When provided, timestamps render as buttons that jump the dashboard cursor. */
  onJump?: (utc: string) => void;
};

function LunationCycleCardView({ data, isStale, error, onRetry, onJump }: ViewProps) {
  const headerSlot = <CardSettingsButton cardId="lunation-cycle" />;

  // Cold load → CardSkeleton
  if (data === null && !error) {
    return (
      <CardShell title="LUNATION CYCLE" headerSlot={headerSlot}>
        <CardSkeleton variant="lunation-cycle" />
      </CardShell>
    );
  }

  // Error → CardError with literal UI-SPEC copy
  if (error) {
    return (
      <CardShell title="LUNATION CYCLE" headerSlot={headerSlot}>
        <CardError
          heading="Couldn't load lunation data."
          body="The ephemeris service didn't respond. Try again in a moment."
          onRetry={onRetry}
        />
      </CardShell>
    );
  }

  // Success
  // (data is non-null here per the guard above; TypeScript narrowing.)
  if (!data) return null;

  const cyclePct = Math.max(0, Math.min(100, data.cyclePercent));

  return (
    <CardShell title="LUNATION CYCLE" headerSlot={headerSlot} isStale={isStale}>
      <div className="space-y-4">
        <PhaseRow
          icon={<Circle size={16} aria-hidden="true" />}
          label="Last new moon"
          event={data.lastNew}
          onJump={onJump}
        />
        <PhaseRow
          icon={<CircleDashed size={16} aria-hidden="true" />}
          label="Next full moon"
          event={data.nextFull}
          onJump={onJump}
        />
        <PhaseRow
          icon={<Circle size={16} aria-hidden="true" />}
          label="Next new moon"
          event={data.nextNew}
          onJump={onJump}
        />

        {/*
         * Cycle indicator visualization (MoonPhaseRow / PhaseGlyph / LIT_PATHS)
         * was removed here because (a) the current lunar phase is already
         * surfaced by SkyNowCard's primary line, and (b) a 9-glyph SVG strip
         * inside this card created vertical-rhythm inconsistency with its
         * top-row sibling. The full implementation lives in git history at
         * the commit immediately before this one — `git revert` brings it
         * back if we want a visual cycle affordance again.
         */}
        <div
          className="sr-only"
          role="progressbar"
          aria-valuenow={Math.round(cyclePct)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Lunation cycle progress"
        />
      </div>
    </CardShell>
  );
}

// ---------------------------------------------------------------------------
// Row helper
// ---------------------------------------------------------------------------

type PhaseEvent = LunationData["lastNew"];

function PhaseRow({
  icon,
  label,
  event,
  onJump,
}: {
  icon: React.ReactNode;
  label: string;
  event: PhaseEvent;
  onJump?: (utc: string) => void;
}) {
  const timestamp = event.label ?? formatTimestamp(event.utc);
  const suffix = ` \u00B7 ${event.sign} ${event.degree}\u00B0`;
  const tsClass =
    "text-[20px] font-bold underline decoration-dotted underline-offset-4 hover:text-accent-pink focus:outline-none focus:ring-2 focus:ring-accent-pink rounded-sm";
  const tsStyle = { fontFamily: "var(--font-space-grotesk)" } as const;

  return (
    <div className="flex items-center gap-3">
      <span className="shrink-0">{icon}</span>
      <span className="text-base font-medium">{label}</span>
      <span
        className="text-[20px] font-bold"
        style={{ fontFamily: "var(--font-space-grotesk)" }}
      >
        {onJump ? (
          <button
            type="button"
            onClick={() => onJump(event.utc)}
            className={tsClass}
            style={tsStyle}
            title="Jump dashboard to this moment"
          >
            {timestamp}
          </button>
        ) : (
          <span style={tsStyle}>{timestamp}</span>
        )}
        {suffix}
      </span>
    </div>
  );
}

function formatTimestamp(utc: string): string {
  // Browser local zone formatted per UI-SPEC: "Apr 17, 7:52 AM EDT".
  // Falls back to ISO-ish substring if luxon parse yields invalid DateTime.
  try {
    const dt = DateTime.fromISO(utc).setZone(
      typeof Intl !== "undefined"
        ? Intl.DateTimeFormat().resolvedOptions().timeZone
        : "utc",
    );
    if (!dt.isValid) return utc;
    return dt.toFormat("MMM d, h:mm a ZZZZ");
  } catch {
    return utc;
  }
}
