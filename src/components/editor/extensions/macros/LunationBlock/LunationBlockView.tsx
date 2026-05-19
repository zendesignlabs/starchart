"use client";
import { NodeViewWrapper } from "@tiptap/react";
import type { NodeViewProps } from "@tiptap/react";
import { DateTime } from "luxon";

/**
 * /lunation view — Pattern 2 (frozen-at-insertion).
 *
 * MUST NOT call fetch. Renders lunation cycle anchors from frozen
 * attrs.data ({ previousNew, nextFull, nextNew, currentPhase }).
 * Enforced by src/__tests__/lib/pattern-2-enforcement.test.ts.
 */

interface LunationEvent {
  utc: string;
  sign: string;
  degree: number;
}

interface CurrentPhase {
  name: string;
  glyph?: string;
}

interface Data {
  previousNew?: LunationEvent;
  nextFull?: LunationEvent;
  nextNew?: LunationEvent;
  currentPhase?: CurrentPhase;
}

interface DisplayConfig {
  cycleAnchor?: "current" | "previousNew" | "nextFull" | "nextNew";
}

const SIGN_LABELS: Record<string, string> = {
  aries: "Aries",
  taurus: "Taurus",
  gemini: "Gemini",
  cancer: "Cancer",
  leo: "Leo",
  virgo: "Virgo",
  libra: "Libra",
  scorpio: "Scorpio",
  sagittarius: "Sagittarius",
  capricorn: "Capricorn",
  aquarius: "Aquarius",
  pisces: "Pisces",
};

function formatTimestamp(utc: string, timezone: string | null): string {
  try {
    return DateTime.fromISO(utc, { zone: "utc" })
      .setZone(timezone ?? "local")
      .toFormat("LLLL d, yyyy · h:mm a ZZZZ");
  } catch {
    return utc;
  }
}

function formatDegree(degree: number): string {
  return `${degree.toFixed(1)}°`;
}

function formatEvent(
  event: LunationEvent | undefined,
  label: string,
  timezone: string | null
): React.ReactNode {
  if (!event) return null;
  const sign = SIGN_LABELS[event.sign] ?? event.sign;
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-0.5">
      <span className="text-text-secondary text-sm min-w-[8rem]">{label}</span>
      <span className="text-sm tabular-nums text-text-primary">
        {formatTimestamp(event.utc, timezone)} · {sign} {formatDegree(event.degree)}
      </span>
    </div>
  );
}

export function LunationBlockView({ node }: NodeViewProps) {
  const data = (node.attrs.data ?? {}) as Data;
  const displayConfig = (node.attrs.displayConfig ?? {}) as DisplayConfig;
  const timezone = (node.attrs.timezone as string | null) ?? null;
  const anchor = displayConfig.cycleAnchor ?? "current";

  return (
    <NodeViewWrapper
      className="lunation-block my-6"
      data-macro="lunation"
      data-cycle-anchor={anchor}
    >
      <div className="text-xs text-text-secondary font-bold uppercase tracking-wider mb-2">
        Lunation cycle
      </div>

      {data.currentPhase && (
        <div className="mb-2 flex items-baseline gap-2">
          <span className="text-2xl leading-none">{data.currentPhase.glyph ?? "🌒"}</span>
          <span className="text-base font-bold text-text-primary">{data.currentPhase.name}</span>
        </div>
      )}

      <div className="space-y-1">
        {formatEvent(data.previousNew, "Previous new", timezone)}
        {formatEvent(data.nextFull, "Next full", timezone)}
        {formatEvent(data.nextNew, "Next new", timezone)}
      </div>
    </NodeViewWrapper>
  );
}
