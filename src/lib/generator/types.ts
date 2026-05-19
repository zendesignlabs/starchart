// ─── Generator Types ──────────────────────────────────────────────────────────
// Shared contracts for all generator modules.
// These types are consumed by resolver.ts, template.ts, and assembler.ts.

import type { ParanHitInfo } from "./paran-helpers";

export interface LocationContext {
  lat: number;
  lng: number;
  name: string;
}

export interface AcgLine {
  planet: string;
  lineType: string; // "AC" | "DC" | "MC" | "IC"
  coordinates: [number, number][];
  color: string;
  weight: number;
  dashed: boolean;
  visible: boolean;
}

export interface MacroRecord {
  id: string;
  title: string;
  triggerKey: string;
  contentJson: { type: string; content?: unknown[] };
  tags: {
    planet?: string;
    angle?: string;
    planet_1?: string;
    planet_2?: string;
    sign?: string;
    house?: string;
    variant?: string;
    tone?: string;
  };
}

export interface GeneratorContext {
  reportId: string;
  reportType: "NATAL" | "RELOCATION" | "SOLAR_RETURN";
  personId: string;
  personName: string;
  chartDataAt?: string | null; // Person.updatedAt at generation time; busts cached natal SVGs
  chartData: unknown; // actual shape varies — adapter normalizes
  acgLines: AcgLine[];
  allMacros: MacroRecord[];
  location?: LocationContext; // required for RELOCATION
  birthLat?: number | null;   // from /api/people/[id] response — for natal map centering
  birthLng?: number | null;   // from /api/people/[id] response — for natal map centering
  paranHits?: ParanHitInfo[]; // paran contacts from /api/parans/[personId]
  srReturnDateUTC?: string | null;   // SolarReturnChart.returnDatetime ISO string
  srReturnLat?: number | null;       // SolarReturnChart.locationLat
  srReturnLng?: number | null;       // SolarReturnChart.locationLng
  srReturnLocationLabel?: string | null; // SolarReturnChart.locationLabel
  srReturnYear?: number | null;      // SolarReturnChart.returnYear
  natalChartData?: unknown | null;   // Person.chartData for GEN-02 natal overlay
}

export interface ResolvedSection {
  planet: string;
  angle: string;
  source: "exact" | "composed" | "planet-only" | "angle-only" | "fallback";
  content: unknown[]; // TipTap node array (paragraph nodes)
}
