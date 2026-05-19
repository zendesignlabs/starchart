"use client";

/**
 * TransitChartCard — full-width transit chart wheel at the top of /now.
 *
 * Live-only (no controlled mode — there's no test fixture for SVG strings).
 * Subscribes to cursorUTC via CursorContext + AbortController template
 * (RESEARCH §Pattern 5, copied verbatim from SkyNowCard) so rapid scrubs do
 * not race. Body is the raw SVG string from /api/now/chart-svg, dropped in
 * via dangerouslySetInnerHTML — the proxy is the only source of that markup,
 * so injection risk is bounded by our own ephemeris service.
 *
 * Sizing: max-w-[720px] centered. SVG itself is 600×600 from the renderer
 * but we let it scale-to-fit so the wheel reads at any column width.
 *
 * Renders no border/title (the SVG carries its own outer ring) — visually
 * sits "above" the 4-card grid as a hero on the cream background.
 */

import { useCallback, useEffect, useState } from "react";
import { useCursor } from "@/app/(app)/now/CursorContext";
import { usePlanetHoverTooltip } from "@/components/editor/extensions/macros/usePlanetHoverTooltip";

const ERROR_HEADING = "Couldn't draw the chart.";
const ERROR_BODY = "The ephemeris service didn't respond. Try again in a moment.";

export function TransitChartCard() {
  const { cursorUTC } = useCursor();
  const [svg, setSvg] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [isStale, setIsStale] = useState(false);
  const [refetchKey, setRefetchKey] = useState(0);
  const { ref, tooltip } = usePlanetHoverTooltip<HTMLDivElement>();

  useEffect(() => {
    const ctrl = new AbortController();
    setIsStale(true);
    setError(null);
    fetch(`/api/now/chart-svg?cursor=${encodeURIComponent(cursorUTC)}`, {
      signal: ctrl.signal,
    })
      .then((r) => {
        if (!r.ok) throw new Error(`${r.status}`);
        return r.text();
      })
      .then((text) => {
        setSvg(text);
        setIsStale(false);
      })
      .catch((e: Error) => {
        if (e.name === "AbortError") return;
        setError(e);
        setIsStale(false);
      });
    return () => ctrl.abort();
  }, [cursorUTC, refetchKey]);

  const refetch = useCallback(() => setRefetchKey((k) => k + 1), []);

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <p className="text-base font-bold mb-1">{ERROR_HEADING}</p>
        <p className="text-sm text-text-secondary mb-3">{ERROR_BODY}</p>
        <button
          type="button"
          onClick={refetch}
          className="px-3 py-1.5 text-sm font-bold border-4 border-border-black bg-accent-yellow text-text-primary shadow-[4px_4px_0px_0px_#0A0A0A] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0px_0px_#0A0A0A] transition-all"
        >
          Retry
        </button>
      </div>
    );
  }

  if (svg === null) {
    return (
      <div
        className="mx-auto w-full max-w-[720px] aspect-square animate-pulse rounded-full bg-background-secondary/40"
        aria-busy="true"
      />
    );
  }

  return (
    <div
      ref={ref}
      className={`relative mx-auto w-full max-w-[720px] transition-opacity duration-150 motion-safe:transition-opacity ${
        isStale ? "opacity-70" : ""
      }`}
      aria-busy={isStale}
    >
      <div
        className="[&>svg]:w-full [&>svg]:h-auto [&>svg]:block"
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      {tooltip}
    </div>
  );
}
