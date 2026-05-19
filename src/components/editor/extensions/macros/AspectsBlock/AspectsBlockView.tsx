"use client";
import { NodeViewWrapper } from "@tiptap/react";
import type { NodeViewProps } from "@tiptap/react";
import { DateTime } from "luxon";

/**
 * /aspects view — Pattern 2 (frozen-at-insertion).
 *
 * MUST NOT call fetch. Renders aspects from frozen attrs.data.aspects.
 * Enforced by src/__tests__/lib/pattern-2-enforcement.test.ts.
 */

interface Aspect {
  planetA: string;
  planetB: string;
  type: string;
  orb: number;
  applying: boolean;
}

interface Data {
  aspects?: Aspect[];
  calculatedAt?: string;
}

interface DisplayConfig {
  orb?: number;
  aspectTypes?: string[];
  showMinors?: boolean;
}

interface Location {
  lat: number;
  lng: number;
  name: string;
}

const PLANET_LABELS: Record<string, string> = {
  sun: "Sun",
  moon: "Moon",
  mercury: "Mercury",
  venus: "Venus",
  mars: "Mars",
  jupiter: "Jupiter",
  saturn: "Saturn",
  uranus: "Uranus",
  neptune: "Neptune",
  pluto: "Pluto",
  chiron: "Chiron",
  north_node: "North Node",
};

const ASPECT_LABELS: Record<string, string> = {
  conjunction: "conjunct",
  opposition: "opposite",
  square: "square",
  trine: "trine",
  sextile: "sextile",
  semisextile: "semi-sextile",
  semisquare: "semi-square",
  sesquiquadrate: "sesquiquadrate",
  quincunx: "quincunx",
};

function formatMoment(utc: string | null, timezone: string | null): string {
  if (!utc) return "";
  try {
    return DateTime.fromISO(utc, { zone: "utc" })
      .setZone(timezone ?? "local")
      .toFormat("LLLL d, yyyy · h:mm a ZZZZ");
  } catch {
    return utc;
  }
}

export function AspectsBlockView(props: NodeViewProps) {
  const node = props.node as unknown as {
    attrs: {
      momentUTC: string | null;
      timezone: string | null;
      location: Location | null;
      data: Data | null;
      displayConfig: DisplayConfig | null;
    };
  };
  const { momentUTC, timezone, location, data, displayConfig } = node.attrs;
  const aspects = (data?.aspects ?? []).slice().sort((a, b) => a.orb - b.orb);
  const orb = displayConfig?.orb;
  const showMinors = displayConfig?.showMinors ?? false;

  return (
    <NodeViewWrapper className="aspects-block my-6">
      <div contentEditable={false}>
        <div className="text-xs text-text-secondary font-bold uppercase tracking-wider mb-2 break-words">
          Aspects — {formatMoment(momentUTC, timezone)}
          {location?.name ? ` · ${location.name}` : ""}
          {typeof orb === "number" ? ` · orb ${orb}°` : ""}
          {showMinors ? " (incl. minors)" : ""}
        </div>
        {aspects.length === 0 ? (
          <p className="text-sm text-text-secondary italic">No aspects within orb at this moment.</p>
        ) : (
          <ul className="space-y-1 tabular-nums">
            {aspects.map((a, i) => {
              const label = ASPECT_LABELS[a.type] ?? a.type;
              return (
                <li
                  key={`${a.planetA}-${a.planetB}-${a.type}-${i}`}
                  className="text-base text-text-primary"
                >
                  {PLANET_LABELS[a.planetA] ?? a.planetA} {label}{" "}
                  {PLANET_LABELS[a.planetB] ?? a.planetB} · {a.orb.toFixed(2)}°{" "}
                  {a.applying ? "applying" : "separating"}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </NodeViewWrapper>
  );
}
