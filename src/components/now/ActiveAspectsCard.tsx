"use client";

/**
 * ActiveAspectsCard — DASH-05 acceptance.
 *
 * Renders a table of currently-active planetary aspects sorted ascending by
 * orb (tightest first), with applying/separating direction. Empty result
 * displays UI-SPEC-locked copy:
 *   "No tight aspects right now."
 *   "Widen the orb in this card's settings to see more."
 *
 * DUAL-MODE COMPONENT (intentional reconciliation between plan + test stubs):
 *   - Controlled mode: pass {data, isStale, error} props directly. Used by
 *     active-aspects-card.test.tsx for fixture-driven render assertions and
 *     by future plan 11-15 callers if needed.
 *   - Autonomous mode (production): omit controlled props. The component
 *     reads cursorUTC from useCursor() and refetches /api/now/aspects-at-moment
 *     via the locked AbortController template (RESEARCH §Pattern 5 verbatim).
 *
 * Per-card orb / minors overrides come from props (defaultOrb / defaultMinors)
 * threaded by NowDashboardClient from initialProfile (Phase 9 schema). Plan
 * 11-15 will rewire these to read from useDashboardPreferences() instead.
 *
 * Display-only: gear button rendered by CardSettingsButton (cardId=
 * "active-aspects"). The button's outer wrapper preserves the gear-slot
 * data-testid (per plan 11-15) so existing E2E queries keep resolving.
 * The popover wires to the orb slider + minor toggle.
 */

import { useCallback, useEffect, useState } from "react";
import { CardShell } from "@/components/now/CardShell";
import { CardSkeleton } from "@/components/now/CardSkeleton";
import { CardError } from "@/components/now/CardError";
import { CardSettingsButton } from "@/components/now/CardSettingsButton";
import { useCursor } from "@/app/(app)/now/CursorContext";
import { useDashboardPrefs } from "@/app/(app)/now/DashboardPreferencesContext";

// Aspect shape mirrors /api/now/aspects-at-moment response. The fields
// {aspect, planetA, planetB, orb, direction} are the canonical contract
// shared with active-aspects-card.test.tsx. Optional decorations (glyphs,
// orb breakdown) render when present per UI-SPEC §"Active Aspects" geometry.
export type Aspect = {
  aspect: string;
  planetA: string;
  planetB: string;
  orb: number;
  direction: "applying" | "separating";
  // Optional UI-SPEC enrichments — render when API supplies them.
  planetAGlyph?: string;
  planetBGlyph?: string;
  aspectSymbol?: string;
  orbDeg?: number;
  orbMin?: number;
  isMinor?: boolean;
};

export type AspectsResp = { aspects: Aspect[] };

type Props = {
  // Controlled-mode props (test contract):
  data?: AspectsResp | null;
  isStale?: boolean;
  error?: Error | null;
  // Autonomous-mode props (production wiring from NowDashboardClient):
  defaultOrb?: number;
  defaultMinors?: boolean;
};

// Format a decimal orb as `D°MM'` for display. Uses orbDeg/orbMin when the
// API supplies them; otherwise derives from the decimal `orb` field.
function formatOrb(a: Aspect): string {
  if (typeof a.orbDeg === "number" && typeof a.orbMin === "number") {
    return `${a.orbDeg}°${String(a.orbMin).padStart(2, "0")}'`;
  }
  const deg = Math.floor(a.orb);
  const min = Math.round((a.orb - deg) * 60);
  return `${deg}°${String(min).padStart(2, "0")}'`;
}

// Title-case helper for aspect type column (e.g., `trine` → `Trine`).
function titleCase(s: string): string {
  return s.length === 0 ? s : s.charAt(0).toUpperCase() + s.slice(1);
}

const HEADER_SLOT = <CardSettingsButton cardId="active-aspects" />;

const EMPTY_HEADING = "No tight aspects right now.";
const EMPTY_BODY = "Widen the orb in this card's settings to see more.";
const ERROR_HEADING = "Couldn't load active aspects.";
const ERROR_BODY = "The ephemeris service didn't respond. Try again in a moment.";

export function ActiveAspectsCard(props: Props) {
  const { prefs } = useDashboardPrefs();
  if ((prefs.hidden ?? []).includes("active-aspects")) return null;

  const isControlled =
    props.data !== undefined ||
    props.isStale !== undefined ||
    props.error !== undefined;

  if (isControlled) {
    return (
      <ControlledActiveAspectsCard
        data={props.data ?? null}
        isStale={props.isStale ?? false}
        error={props.error ?? null}
      />
    );
  }

  return (
    <AutonomousActiveAspectsCard
      defaultOrb={props.defaultOrb}
      defaultMinors={props.defaultMinors}
    />
  );
}

// --------------------------------------------------------------------------
// Autonomous mode — production path. Reads cursorUTC from CursorContext and
// refetches via the locked AbortController template on every cursorUTC,
// orb, or minors change.
// --------------------------------------------------------------------------

function AutonomousActiveAspectsCard({
  defaultOrb,
  defaultMinors,
}: {
  defaultOrb?: number;
  defaultMinors?: boolean;
}) {
  const { cursorUTC } = useCursor();
  const { prefs } = useDashboardPrefs();
  // Per-card settings precedence (plan 11-15): user-tweaked popover values
  // win over the profile-level defaults threaded by NowDashboardClient.
  // Falls back to literal defaults (6° / no minors) when neither source has
  // a value.
  const orb = prefs.cardConfigs?.["active-aspects"]?.orb ?? defaultOrb ?? 6;
  const includeMinors =
    prefs.cardConfigs?.["active-aspects"]?.includeMinors ?? defaultMinors ?? false;

  const [data, setData] = useState<AspectsResp | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [isStale, setIsStale] = useState(false);
  const [refetchKey, setRefetchKey] = useState(0);

  // Locked AbortController template (RESEARCH §Pattern 5 verbatim, with
  // URL swapped + orb/minors deps added — IDENTICAL pattern to SkyNowCard).
  useEffect(() => {
    const ctrl = new AbortController();
    setIsStale(true);
    setError(null);
    const url = `/api/now/aspects-at-moment?cursor=${encodeURIComponent(cursorUTC)}&orb=${orb}&minors=${includeMinors ? "true" : "false"}`;
    fetch(url, { signal: ctrl.signal })
      .then((r) => {
        if (!r.ok) throw new Error(`${r.status}`);
        return r.json();
      })
      .then((j: AspectsResp) => {
        setData(j);
        setIsStale(false);
      })
      .catch((e: Error) => {
        if (e.name === "AbortError") return; // silent
        setError(e);
        setIsStale(false);
      });
    return () => ctrl.abort();
  }, [cursorUTC, orb, includeMinors, refetchKey]);

  const refetch = useCallback(() => setRefetchKey((k) => k + 1), []);

  return (
    <ControlledActiveAspectsCard
      data={data}
      isStale={isStale}
      error={error}
      onRetry={refetch}
    />
  );
}

// --------------------------------------------------------------------------
// Controlled mode — pure render branch. Used directly by the test suite and
// indirectly by the autonomous wrapper above.
// --------------------------------------------------------------------------

function ControlledActiveAspectsCard({
  data,
  isStale,
  error,
  onRetry,
}: {
  data: AspectsResp | null;
  isStale: boolean;
  error: Error | null;
  onRetry?: () => void;
}) {
  // Cold-load: data null, no error → skeleton.
  if (data === null && !error) {
    return (
      <CardShell title="ACTIVE ASPECTS" headerSlot={HEADER_SLOT}>
        <CardSkeleton variant="active-aspects" />
      </CardShell>
    );
  }

  // Error branch: heading + body + Retry.
  if (error) {
    return (
      <CardShell title="ACTIVE ASPECTS" headerSlot={HEADER_SLOT}>
        <CardError
          heading={ERROR_HEADING}
          body={ERROR_BODY}
          onRetry={onRetry ?? (() => {})}
        />
      </CardShell>
    );
  }

  // Empty-state branch: aspects array length 0 → UI-SPEC-locked copy.
  if (data && data.aspects.length === 0) {
    return (
      <CardShell
        title="ACTIVE ASPECTS"
        headerSlot={HEADER_SLOT}
        isStale={isStale}
      >
        <h3 className="text-[20px] font-bold">{EMPTY_HEADING}</h3>
        <p className="text-base font-medium mt-2">{EMPTY_BODY}</p>
      </CardShell>
    );
  }

  // Success branch: ≥1 row. Sort ascending by orb (tightest first), limit
  // visible rows to 10 with a sr-only overflow line per UI-SPEC.
  // Defensive non-null: above branches handle null/empty cases.
  const sorted = [...(data?.aspects ?? [])].sort((a, b) => a.orb - b.orb);
  const visible = sorted.slice(0, 10);
  const overflow = sorted.length - visible.length;

  return (
    <CardShell
      title="ACTIVE ASPECTS"
      headerSlot={HEADER_SLOT}
      isStale={isStale}
    >
      <table className="w-full text-base">
        <thead>
          <tr className="border-b-2 border-border-black text-left">
            <th className="text-xs font-bold uppercase tracking-wider pb-2">
              Aspect
            </th>
            <th className="text-xs font-bold uppercase tracking-wider pb-2">
              Type
            </th>
            <th className="text-xs font-bold uppercase tracking-wider pb-2 text-right">
              Orb
            </th>
            <th className="text-xs font-bold uppercase tracking-wider pb-2 text-right">
              Direction
            </th>
          </tr>
        </thead>
        <tbody>
          {visible.map((a, i) => {
            const isApplying = a.direction === "applying";
            const rowClass = isApplying ? "font-bold" : "font-medium";
            const planetADisplay = a.planetAGlyph ?? a.planetA;
            const planetBDisplay = a.planetBGlyph ?? a.planetB;
            const aspectGlyph = a.aspectSymbol ?? "";
            return (
              <tr
                key={`${a.planetA}-${a.aspect}-${a.planetB}-${i}`}
                className={`border-b border-border-black/20 ${rowClass}`}
              >
                <td className="py-1.5">
                  <span className={isApplying ? "font-bold" : ""}>
                    {planetADisplay} {aspectGlyph} {planetBDisplay}
                  </span>
                  {/* Always render canonical planet names (test fixture
                      contract) even when glyphs are present. */}
                  {(a.planetAGlyph || a.planetBGlyph) && (
                    <span className="sr-only">
                      {a.planetA} {a.aspect} {a.planetB}
                    </span>
                  )}
                </td>
                <td className="py-1.5">{titleCase(a.aspect)}</td>
                <td className="py-1.5 text-right tabular-nums">
                  {formatOrb(a)}
                </td>
                <td className="py-1.5 text-right">
                  <span className={isApplying ? "font-bold" : ""}>
                    {a.direction}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {overflow > 0 && (
        <span className="sr-only">
          {overflow} more aspects available — narrow orb to focus
        </span>
      )}
    </CardShell>
  );
}
