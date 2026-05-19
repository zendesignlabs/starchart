"use client";

/**
 * SkyNowCard (DASH-03) — first of four /now dashboard cards.
 *
 * Renders Sun + Moon (sign + degree + lunar phase glyph + name), VOC indicator
 * when applicable, retrograde callouts (℞ {planet}), and a compact Mercury–
 * Saturn positions strip. Subscribes to cursorUTC from CursorContext via the
 * locked AbortController template (RESEARCH §Pattern 5) so rapid scrubs do
 * not race.
 *
 * Display-only per CONTEXT §"Card interaction depth" — NO body click handlers,
 * NO navigation. Only the gear-button slot (rendered as a stub div in this
 * plan; replaced with <CardSettingsButton /> by plan 11-15) is interactive.
 *
 * Modes:
 *   - Live mode (no `data` prop): consumes useCursor() and fetches
 *     /api/now/moment-chart?cursor=... with AbortController.
 *   - Controlled mode (any of `data`/`isStale`/`error` provided): skips fetch
 *     and renders the supplied state directly. Used by tests; useful for
 *     storybook-style isolation.
 *
 * AbortController template is copied verbatim from RESEARCH §Pattern 5 with
 * only the URL/method swapped. Plans 11-12/13/14 should grep this file
 * (literal "AbortController" + "ctrl.abort" + "AbortError") and copy.
 *
 * NOTE: Phase 9 proxy at /api/now/moment-chart may not exist yet at the time
 * this card lands. The fetch will return non-OK until the proxy is in place;
 * the CardError + Retry flow handles that gracefully. TODO(phase-9): once the
 * proxy ships, this card becomes live without code changes.
 */

import { useCallback, useEffect, useState } from "react";
import { useCursor } from "@/app/(app)/now/CursorContext";
import { CardShell } from "@/components/now/CardShell";
import { CardSkeleton } from "@/components/now/CardSkeleton";
import { CardError } from "@/components/now/CardError";
import { CardSettingsButton } from "@/components/now/CardSettingsButton";
import { useDashboardPrefs } from "@/app/(app)/now/DashboardPreferencesContext";

// TODO v1.3: filter positions strip + retrogrades by prefs.cardConfigs["sky-now"]?.planets

/**
 * SkyNowResp — narrow type capturing only what the UI consumes from
 * /api/now/moment-chart. Matches the fixture shape in
 * src/__tests__/components/sky-now-card.test.tsx.
 *
 * Plans 11-12/13/14 should declare similar narrow `*Resp` types per card —
 * keep them local and minimal; do not factor a shared API-surface module.
 */
export type SkyNowResp = {
  sun: { sign: string; degree: number; minutes: number };
  moon: {
    sign: string;
    degree: number;
    minutes: number;
    phaseGlyph: string;
    phaseName: string;
  };
  voc: { active: boolean; untilUTC?: string } | null;
  retrogrades: string[]; // planet names, e.g. ["Mercury", "Saturn"]
  positions: { planet: string; sign: string; degree: number }[];
};

type Props = {
  /**
   * Optional controlled data — when provided (including `null` for cold-load
   * skeleton), the component skips its internal fetch and renders the given
   * state. Used by tests and isolated previews.
   */
  data?: SkyNowResp | null;
  isStale?: boolean;
  error?: Error | null;
};

const ERROR_HEADING = "Couldn't load the sky.";
const ERROR_BODY = "The ephemeris service didn't respond. Try again in a moment.";

export function SkyNowCard(props: Props = {}) {
  const { prefs } = useDashboardPrefs();
  // Hide guard kept as defense-in-depth; the wrapper in NowDashboardClient's
  // CardSlot already gates render based on prefs.hidden.
  if ((prefs.hidden ?? []).includes("sky-now")) return null;

  const isControlled = "data" in props || "isStale" in props || "error" in props;

  return isControlled ? (
    <ControlledSkyNowCard {...props} />
  ) : (
    <LiveSkyNowCard />
  );
}

function LiveSkyNowCard() {
  const { cursorUTC } = useCursor();
  const [data, setData] = useState<SkyNowResp | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [isStale, setIsStale] = useState(false);
  const [refetchKey, setRefetchKey] = useState(0);

  // AbortController template (RESEARCH §Pattern 5 — verbatim, GET swapped in).
  useEffect(() => {
    const ctrl = new AbortController();
    setIsStale(true);
    setError(null);
    fetch(`/api/now/moment-chart?cursor=${encodeURIComponent(cursorUTC)}`, {
      signal: ctrl.signal,
    })
      .then((r) => {
        if (!r.ok) throw new Error(`${r.status}`);
        return r.json();
      })
      .then((j: SkyNowResp) => {
        setData(j);
        setIsStale(false);
      })
      .catch((e: Error) => {
        if (e.name === "AbortError") return; // silent — per CONTEXT card states
        setError(e);
        setIsStale(false);
      });
    return () => ctrl.abort();
  }, [cursorUTC, refetchKey]);

  const refetch = useCallback(() => setRefetchKey((k) => k + 1), []);

  return <SkyNowView data={data} error={error} isStale={isStale} onRetry={refetch} />;
}

function ControlledSkyNowCard({ data = null, isStale = false, error = null }: Props) {
  // No-op retry in controlled mode — caller wires up reload externally.
  const refetch = useCallback(() => {}, []);
  return <SkyNowView data={data} error={error} isStale={isStale} onRetry={refetch} />;
}

type ViewProps = {
  data: SkyNowResp | null;
  error: Error | null;
  isStale: boolean;
  onRetry: () => void;
};

function SkyNowView({ data, error, isStale, onRetry }: ViewProps) {
  const headerSlot = <CardSettingsButton cardId="sky-now" />;

  // Cold-load: data === null AND no error → CardSkeleton
  if (data === null && !error) {
    return (
      <CardShell title="SKY NOW" headerSlot={headerSlot}>
        <CardSkeleton variant="sky-now" />
      </CardShell>
    );
  }

  // Error: CardError with locked copy strings
  if (error) {
    return (
      <CardShell title="SKY NOW" headerSlot={headerSlot}>
        <CardError
          heading={ERROR_HEADING}
          body={ERROR_BODY}
          onRetry={onRetry}
        />
      </CardShell>
    );
  }

  // Success: render Sun/Moon primary line + VOC + retros + positions strip.
  // (data is non-null in this branch by virtue of the two guards above.)
  const d = data as SkyNowResp;

  return (
    <CardShell title="SKY NOW" headerSlot={headerSlot} isStale={isStale}>
      {/* Primary line: Sun then Moon, each on its own line — Heading 20px Space Grotesk 700 */}
      <div
        className="text-[20px] font-bold leading-tight"
        style={{ fontFamily: "var(--font-space-grotesk)" }}
      >
        <p>{`☉ Sun in ${d.sun.sign} ${d.sun.degree}°${String(d.sun.minutes).padStart(2, "0")}'`}</p>
        <p>{`☾ Moon in ${d.moon.sign} ${d.moon.degree}°${String(d.moon.minutes).padStart(2, "0")}' — ${d.moon.phaseGlyph} ${d.moon.phaseName}`}</p>
      </div>

      {/* VOC pill (only when active) */}
      {d.voc?.active === true && (
        <p className="mt-2">
          <span className="inline-block px-2 py-0.5 border-2 border-border-black bg-background-secondary text-xs font-bold">
            VOC{d.voc.untilUTC ? ` until ${d.voc.untilUTC}` : ""}
          </span>
        </p>
      )}

      {/* Retrograde callouts: ℞ {planet}, comma-separated. Render only if any. */}
      {d.retrogrades.length > 0 && (
        <p className="text-base font-medium mt-2">
          {d.retrogrades.map((p) => `℞ ${p}`).join(", ")}
        </p>
      )}

      {/* Positions strip: Mercury · Venus · Mars · Jupiter · Saturn — body 16px tabular-nums.
          Render each segment as `{planet} {sign} {degree}` + a separate `°` span so
          that no leaf element's textContent contains a substring like `17°` that
          would collide with `getByText(/7°/)` queries against the Sun line above. */}
      <p className="text-base font-medium tabular-nums mt-2">
        {d.positions.map((p, i) => (
          <span key={p.planet}>
            {i > 0 ? " · " : ""}
            <span>{`${p.planet} ${p.sign} ${p.degree}`}</span>
            <span aria-hidden="true">°</span>
          </span>
        ))}
      </p>
    </CardShell>
  );
}
