"use client";
import { NodeViewWrapper } from "@tiptap/react";
import type { NodeViewProps } from "@tiptap/react";
import { DateTime } from "luxon";
import { usePlanetHoverTooltip } from "../usePlanetHoverTooltip";

/**
 * /transits view — Pattern 2 (frozen-at-insertion).
 *
 * Renders a frozen chart-wheel SVG string from attrs.svg. MUST NOT call fetch
 * on render — enforced by src/__tests__/lib/pattern-2-enforcement.test.ts.
 */

interface Location {
  lat: number;
  lng: number;
  name: string;
}

function formatMoment(utc: string | null, timezone: string | null): string {
  if (!utc) return "";
  try {
    const dt = DateTime.fromISO(utc, { zone: "utc" }).setZone(timezone ?? "local");
    return dt.toFormat("LLLL d, yyyy · h:mm a ZZZZ");
  } catch {
    return utc;
  }
}

export function TransitsBlockView(props: NodeViewProps) {
  const node = props.node as unknown as {
    attrs: {
      momentUTC: string | null;
      timezone: string | null;
      location: Location | null;
      svg: string | null;
    };
  };
  const { momentUTC, timezone, location, svg } = node.attrs;
  const { ref, tooltip } = usePlanetHoverTooltip<HTMLDivElement>();

  return (
    <NodeViewWrapper className="transits-block my-6">
      <div contentEditable={false}>
        <div className="text-xs text-text-secondary font-bold uppercase tracking-wider mb-2 break-words">
          Transits — {formatMoment(momentUTC, timezone)}
          {location?.name ? ` · ${location.name}` : ""}
        </div>
        {svg ? (
          <div ref={ref} className="relative mx-auto w-full max-w-[600px]">
            <div
              className="[&>svg]:w-full [&>svg]:h-auto [&>svg]:block"
              dangerouslySetInnerHTML={{ __html: svg }}
              suppressHydrationWarning
            />
            {tooltip}
          </div>
        ) : (
          <div className="text-sm text-text-secondary italic">
            Chart unavailable.
          </div>
        )}
      </div>
    </NodeViewWrapper>
  );
}
