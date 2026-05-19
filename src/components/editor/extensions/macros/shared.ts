// Shared types and helpers for Phase 10 editor macros.
// Imported by all 4 macro Node extensions and the MomentConfigPopover.

/**
 * Discriminated union: which macro a popover/handler is configuring.
 * Each macro has a fixed `fields` array driving MomentConfigPopover rendering.
 */
export type MacroKind = "transits" | "aspects" | "lunation" | "transitsTo" | "biwheelTransit";

export type MacroFields =
  | { macro: "transits";       fields: ["moment", "location"] }
  | { macro: "aspects";        fields: ["moment", "orb", "planets", "aspectTypes", "showMinors"] }
  | { macro: "lunation";       fields: ["moment", "cycleAnchor"] }
  | { macro: "transitsTo";     fields: ["moment", "orb", "planets", "aspectTypes"] }
  | { macro: "biwheelTransit"; fields: ["moment", "location"] };

export const MACRO_FIELDS: Record<MacroKind, MacroFields["fields"]> = {
  transits:       ["moment", "location"],
  aspects:        ["moment", "orb", "planets", "aspectTypes", "showMinors"],
  lunation:       ["moment", "cycleAnchor"],
  transitsTo:     ["moment", "orb", "planets", "aspectTypes"],
  biwheelTransit: ["moment", "location"],
};

/**
 * Static-block attrs (Pattern 2). All 3 static macros (transits, aspects, lunation)
 * share this shape — `data` is the frozen calculation result, `displayConfig`
 * is the per-macro UI configuration that drove the calculation.
 */
export interface StaticBlockAttrs {
  momentUTC: string | null;
  location: { lat: number; lng: number; name: string } | null;
  data: unknown | null;
  displayConfig: unknown | null;
}

/**
 * Hybrid live/static NodeView block (/transits-to only).
 * `chartDataAt` semantically aliases "the value of Person.updatedAt at fetch time"
 * — the schema does NOT have a Person.chartUpdatedAt column (see RESEARCH §Pitfall 2).
 */
export interface TransitsToBlockAttrs {
  personId: string | null;
  personName: string;
  momentUTC: string | null;
  orb: number;
  includeMinors: boolean;
  cachedData: unknown | null;
  cachedAt: string | null;
  chartDataAt: string | null;
}

/**
 * 50KB cap heuristic per RESEARCH §Pitfall 6. If `JSON.stringify(data).length > 50_000`,
 * drop `cachedData` (set to null) and let the NodeView lazy-fetch on first view.
 */
export const CACHED_DATA_SIZE_LIMIT = 50_000;
