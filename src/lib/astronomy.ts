/**
 * Astronomy helpers shared by /api/now/* proxies and the dashboard cards.
 *
 * Single source of truth for:
 *   - sign + degree + minutes decomposition from ecliptic longitude
 *   - moon phase classification from sun-moon longitude diff
 *
 * NOT a single source of truth for: positions themselves (those come from
 * the ephemeris service / sweph) — only DERIVATIONS from positions live here.
 */

export const SIGNS = [
  "Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
  "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces",
] as const;

export type Sign = (typeof SIGNS)[number];

export type LongitudeDecomposition = {
  sign: Sign;
  degree: number;   // 0..29
  minutes: number;  // 0..59
};

/** Normalize longitude to [0, 360). */
export function normalizeLongitude(longitude: number): number {
  return ((longitude % 360) + 360) % 360;
}

/** Decompose ecliptic longitude into sign + degree + minutes. */
export function decompose(longitude: number): LongitudeDecomposition {
  const lng = normalizeLongitude(longitude);
  const signIdx = Math.floor(lng / 30);
  const within = lng - signIdx * 30;
  const degree = Math.floor(within);
  const minutes = Math.floor((within - degree) * 60);
  return { sign: SIGNS[signIdx], degree, minutes };
}

/**
 * Moon phase index 0..7 (canonical 8-phase cycle).
 *   0 = New, 1 = Waxing Crescent, 2 = First Quarter, 3 = Waxing Gibbous,
 *   4 = Full, 5 = Waning Gibbous, 6 = Last Quarter, 7 = Waning Crescent
 *
 * Derived from sun-moon longitude diff bucketed at 45° (±22.5° around each
 * cardinal phase). This is the authoritative astronomical classification —
 * cyclePercent (time between previous-new and next-new) is a different
 * quantity and should not be used for phase classification.
 */
export function phaseIndex(sunLongitude: number, moonLongitude: number): number {
  const diff = normalizeLongitude(moonLongitude - sunLongitude);
  // Add 22.5° offset so that 0° (new) is the center of bucket 0, not the boundary.
  return Math.floor(((diff + 22.5) % 360) / 45) % 8;
}

const PHASE_NAMES = [
  "New Moon",
  "Waxing Crescent",
  "First Quarter",
  "Waxing Gibbous",
  "Full Moon",
  "Waning Gibbous",
  "Last Quarter",
  "Waning Crescent",
] as const;

const PHASE_GLYPHS = [
  "🌑", "🌒", "🌓", "🌔", "🌕", "🌖", "🌗", "🌘",
] as const;

export function phaseName(index: number): string {
  return PHASE_NAMES[((index % 8) + 8) % 8];
}

export function phaseGlyph(index: number): string {
  return PHASE_GLYPHS[((index % 8) + 8) % 8];
}

/** Convenience: phase from sun + moon longitudes, returns full label set. */
export function phaseFromLongitudes(sunLongitude: number, moonLongitude: number) {
  const index = phaseIndex(sunLongitude, moonLongitude);
  return {
    index,
    name: phaseName(index),
    glyph: phaseGlyph(index),
  };
}
