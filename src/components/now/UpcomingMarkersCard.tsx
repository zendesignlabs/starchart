"use client";

/**
 * UpcomingMarkersCard — DASH-06.
 *
 * Renders a chronological feed of upcoming astrological events
 * (ingresses, stations, eclipses, major outer-planet aspects) for the
 * next N days from cursor. Subscribes to `cursorUTC` from CursorContext
 * and refetches via the locked AbortController template (RESEARCH §Pattern 5,
 * VERBATIM — identical shape to SkyNow / Lunation / Active Aspects).
 *
 * Two modes (single component, single contract):
 *   - Production (no `data` prop): self-fetches /api/now/upcoming-markers
 *     via useCursor() + useEffect AbortController template.
 *   - Test/storybook (data | isStale | error props provided): renders
 *     directly from injected props, skipping the fetch path entirely
 *     (no useCursor call — works without CursorProvider).
 *
 * Per-card settings (horizonDays, markerTypes) currently default to
 * 30 + all four marker types. Plan 11-15 rewires source to
 * useDashboardPreferences() popover.
 *
 * Display-only — no body click handlers; gear-slot stub kept for 11-15.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, Eye, Pause, Zap } from "lucide-react";
import { DateTime } from "luxon";
import { CardShell } from "@/components/now/CardShell";
import { CardSkeleton } from "@/components/now/CardSkeleton";
import { CardError } from "@/components/now/CardError";
import { CardSettingsButton } from "@/components/now/CardSettingsButton";
import { useCursor } from "@/app/(app)/now/CursorContext";
import { useDashboardPrefs } from "@/app/(app)/now/DashboardPreferencesContext";

export type MarkerType = "ingress" | "station" | "eclipse" | "aspect";

export type Marker = {
  type: MarkerType;
  utc: string;
  label: string;
};

export type MarkersResp = {
  markers: Marker[];
};

type Props = {
  /** Test/storybook injection — when present, skips fetch path. */
  data?: MarkersResp | null;
  /** Test/storybook injection — drives stale-fade in CardShell. */
  isStale?: boolean;
  /** Test/storybook injection — drives CardError branch. */
  error?: Error | null;
  /** Per-card override; defaults to 30 (UI-SPEC §"Upcoming Markers"). */
  defaultHorizonDays?: number;
  /** Per-card override; defaults to all 4 types. */
  defaultTypes?: MarkerType[];
};

const ALL_TYPES: MarkerType[] = ["ingress", "station", "eclipse", "aspect"];

function IconForType({ type }: { type: MarkerType }) {
  if (type === "ingress") return <ArrowRight className="size-3" />;
  if (type === "station") return <Pause className="size-3" />;
  if (type === "eclipse") return <Eye className="size-3" />;
  return <Zap className="size-3" />;
}

function formatTimestamp(utc: string): string {
  // Inline 14px tabular-nums per UI-SPEC §"Upcoming Markers (DASH-06)":
  //   "Mon DD · hh:mm" — luxon format string `MMM d · h:mm a`.
  const dt = DateTime.fromISO(utc, { zone: "utc" }).toLocal();
  if (!dt.isValid) return utc;
  return dt.toFormat("MMM d · h:mm a");
}

/** Pure presentational view — given resolved data/error/isStale, render. */
function UpcomingMarkersView({
  data,
  isStale,
  error,
  onRetry,
  onJump,
}: {
  data: MarkersResp | null;
  isStale: boolean;
  error: Error | null;
  onRetry: () => void;
  /** When provided, timestamps render as buttons that jump the dashboard cursor. */
  onJump?: (utc: string) => void;
}) {
  const headerSlot = <CardSettingsButton cardId="upcoming-markers" />;

  if (data === null && !error) {
    return (
      <CardShell title="UPCOMING MARKERS" headerSlot={headerSlot}>
        <CardSkeleton variant="upcoming-markers" />
      </CardShell>
    );
  }

  if (error) {
    return (
      <CardShell title="UPCOMING MARKERS" headerSlot={headerSlot}>
        <CardError
          heading="Couldn't load upcoming markers."
          body="The ephemeris service didn't respond. Try again in a moment."
          onRetry={onRetry}
        />
      </CardShell>
    );
  }

  if (data && data.markers.length === 0) {
    return (
      <CardShell
        title="UPCOMING MARKERS"
        headerSlot={headerSlot}
        isStale={isStale}
      >
        <div>
          <h3 className="text-[20px] font-bold">
            No markers in the next 30 days.
          </h3>
          <p className="text-base font-medium mt-2">
            Adjust the time horizon in this card&apos;s settings.
          </p>
        </div>
      </CardShell>
    );
  }

  // Defensive ascending sort by utc — server is expected to return sorted,
  // but render-side sort guards against drift.
  const sorted = data
    ? [...data.markers].sort((a, b) => a.utc.localeCompare(b.utc))
    : [];

  return (
    <CardShell
      title="UPCOMING MARKERS"
      headerSlot={headerSlot}
      isStale={isStale}
    >
      <div className="max-h-[400px] overflow-y-auto">
        {sorted.map((m, i) => (
          <div
            key={`${m.utc}-${m.type}-${i}`}
            className="flex items-start gap-4 py-2"
          >
            {onJump ? (
              <button
                type="button"
                onClick={() => onJump(m.utc)}
                className="text-sm font-medium text-text-secondary tabular-nums w-32 shrink-0 text-left underline decoration-dotted underline-offset-4 hover:text-accent-pink focus:outline-none focus:ring-2 focus:ring-accent-pink rounded-sm"
                title="Jump dashboard to this moment"
              >
                {formatTimestamp(m.utc)}
              </button>
            ) : (
              <span className="text-sm font-medium text-text-secondary tabular-nums w-32 shrink-0">
                {formatTimestamp(m.utc)}
              </span>
            )}
            <div className="text-base font-medium flex items-center gap-1">
              <IconForType type={m.type} />
              <span>{m.label}</span>
            </div>
          </div>
        ))}
      </div>
    </CardShell>
  );
}

/**
 * Self-fetching wrapper — calls useCursor() and runs the AbortController
 * fetch loop. Production usage instantiates this branch.
 */
function UpcomingMarkersFetcher({
  horizonDays,
  markerTypes,
}: {
  horizonDays: number;
  markerTypes: MarkerType[];
}) {
  const { cursorUTC, jumpTo } = useCursor();
  const typesKey = useMemo(() => markerTypes.join(","), [markerTypes]);

  const [data, setData] = useState<MarkersResp | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [isStale, setIsStale] = useState(false);
  const [refetchKey, setRefetchKey] = useState(0);

  // AbortController template — VERBATIM per RESEARCH §Pattern 5.
  // IDENTICAL to SkyNow / Lunation / Active Aspects cards (only URL + deps differ).
  useEffect(() => {
    const ctrl = new AbortController();
    setIsStale(true);
    setError(null);
    const url = `/api/now/upcoming-markers?cursor=${encodeURIComponent(cursorUTC)}&horizonDays=${horizonDays}&types=${typesKey}`;
    fetch(url, { signal: ctrl.signal })
      .then((r) => {
        if (!r.ok) throw new Error(`${r.status}`);
        return r.json();
      })
      .then((j: MarkersResp) => {
        setData(j);
        setIsStale(false);
      })
      .catch((e: unknown) => {
        const err = e as { name?: string };
        if (err && err.name === "AbortError") return; // silent
        setError(e instanceof Error ? e : new Error(String(e)));
        setIsStale(false);
      });
    return () => ctrl.abort();
  }, [cursorUTC, horizonDays, typesKey, refetchKey]);

  const refetch = useCallback(() => setRefetchKey((k) => k + 1), []);

  return (
    <UpcomingMarkersView
      data={data}
      isStale={isStale}
      error={error}
      onRetry={refetch}
      onJump={jumpTo}
    />
  );
}

export function UpcomingMarkersCard(props: Props) {
  const { prefs } = useDashboardPrefs();
  if ((prefs.hidden ?? []).includes("upcoming-markers")) return null;

  // Per-card settings precedence (plan 11-15): user-tweaked popover values
  // win over the prop-level defaults threaded by NowDashboardClient.
  const horizonDays =
    prefs.cardConfigs?.["upcoming-markers"]?.horizonDays ??
    props.defaultHorizonDays ??
    30;
  const markerTypes =
    prefs.cardConfigs?.["upcoming-markers"]?.markerTypes ??
    props.defaultTypes ??
    ALL_TYPES;

  // Test-injection mode: data/isStale/error props short-circuit fetch path.
  const isInjected =
    props.data !== undefined ||
    props.isStale !== undefined ||
    props.error !== undefined;

  if (isInjected) {
    return (
      <UpcomingMarkersView
        data={props.data ?? null}
        isStale={props.isStale ?? false}
        error={props.error ?? null}
        onRetry={() => {
          /* injected mode: refetch is a no-op */
        }}
      />
    );
  }

  return (
    <UpcomingMarkersFetcher
      horizonDays={horizonDays}
      markerTypes={markerTypes}
    />
  );
}
