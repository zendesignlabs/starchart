// ─── Paran Helpers ─────────────────────────────────────────────────────────────
// Pure logic for building TipTap paran tables and generating interpretive
// narrative paragraphs from paran hit data.

// ─── Types ────────────────────────────────────────────────────────────────────

/** Mirror of ephemeris-service ParanHitInfo — kept local to avoid cross-service imports. */
export interface ParanHitInfo {
  chartPoint1: string;
  paranType1: string;
  chartPoint2: string;
  paranType2: string;
  latitude: number;
  longitude: number | null;
  orb: number;
  isExact: boolean;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const PLANET_SYMBOLS: Record<string, string> = {
  sun: "☉",
  moon: "☽",
  mercury: "☿",
  venus: "♀",
  mars: "♂",
  jupiter: "♃",
  saturn: "♄",
  uranus: "♅",
  neptune: "♆",
  pluto: "⯓",
};

const PARAN_TYPE_DISPLAY: Record<string, string> = {
  Rise: "Rising",
  Culminate: "Culminating",
  Set: "Setting",
  AntiCulm: "At the Nadir",
};

export const PLANET_MEANING: Record<string, string> = {
  sun: "core identity and vital force",
  moon: "emotional nature, instinct, and need",
  mercury: "mind, communication, and perception",
  venus: "beauty, love, and relational value",
  mars: "drive, desire, and assertion",
  jupiter: "expansion, wisdom, and opportunity",
  saturn: "structure, discipline, and long-term development",
  uranus: "awakening, disruption, and liberation",
  neptune: "dissolution, vision, and transcendence",
  pluto: "transformation, power, and depth",
};

export const PARAN_COMBO_MEANING: Record<string, string> = {
  "AntiCulm/AntiCulm": "a shared secret foundation",
  "AntiCulm/Culminate": "visible and invisible tension",
  "AntiCulm/Rise": "an unearthing",
  "AntiCulm/Set": "letting go into the depths",
  "Culminate/Culminate": "amplified public expression",
  "Culminate/Rise": "emergence meets achievement",
  "Culminate/Set": "climax and denouement",
  "Rise/Rise": "a simultaneous beginning",
  "Rise/Set": "transition, passing the torch",
  "Set/Set": "simultaneous endings",
};

// ─── TipTap node helpers ───────────────────────────────────────────────────────

function cell(text: string) {
  return {
    type: "tableCell",
    content: [{ type: "paragraph", content: [{ type: "text", text: text || "—" }] }],
  };
}

function headerCell(text: string) {
  return {
    type: "tableHeader",
    content: [{ type: "paragraph", content: [{ type: "text", text }] }],
  };
}

// ─── buildParanTable ───────────────────────────────────────────────────────────

/** Build a TipTap table node from a list of paran hits, sorted tightest orb first. */
export function buildParanTable(parans: ParanHitInfo[]): {
  type: string;
  content: Array<{ type: string; content: Array<{ type: string; content: Array<{ type: string; content: Array<{ text: string }> }> }> }>;
} {
  const sorted = [...parans].sort((a, b) => a.orb - b.orb);

  const headerRow = {
    type: "tableRow",
    content: [
      headerCell("Body 1"),
      headerCell("Contact"),
      headerCell("Body 2"),
      headerCell("Contact"),
      headerCell("Orb"),
      headerCell("Latitude"),
    ],
  };

  const dataRows = sorted.map((hit) => {
    const p1Key = hit.chartPoint1.toLowerCase();
    const p2Key = hit.chartPoint2.toLowerCase();
    const p1Symbol = PLANET_SYMBOLS[p1Key] ?? "";
    const p2Symbol = PLANET_SYMBOLS[p2Key] ?? "";
    const p1Display = `${p1Symbol} ${hit.chartPoint1}`.trim();
    const p2Display = `${p2Symbol} ${hit.chartPoint2}`.trim();
    const t1Display = PARAN_TYPE_DISPLAY[hit.paranType1] ?? hit.paranType1;
    const t2Display = PARAN_TYPE_DISPLAY[hit.paranType2] ?? hit.paranType2;
    const orbDisplay = `${hit.orb.toFixed(2)}°`;
    const lat = hit.latitude;
    const latDisplay = `${Math.abs(lat).toFixed(1)}°${lat >= 0 ? "N" : "S"}`;

    return {
      type: "tableRow",
      content: [
        cell(p1Display),
        cell(t1Display),
        cell(p2Display),
        cell(t2Display),
        cell(orbDisplay),
        cell(latDisplay),
      ],
    };
  });

  return {
    type: "table",
    content: [headerRow, ...dataRows],
  };
}

// ─── generateParanNarrative ────────────────────────────────────────────────────

/** Generate an interpretive paragraph for a single paran hit. */
export function generateParanNarrative(hit: ParanHitInfo): string {
  const p1Key = hit.chartPoint1.toLowerCase();
  const p2Key = hit.chartPoint2.toLowerCase();
  const p1Meaning = PLANET_MEANING[p1Key] ?? "celestial energy";
  const p2Meaning = PLANET_MEANING[p2Key] ?? "celestial energy";

  const t1Display = PARAN_TYPE_DISPLAY[hit.paranType1] ?? hit.paranType1;
  const t2Display = PARAN_TYPE_DISPLAY[hit.paranType2] ?? hit.paranType2;

  // Sort the paranTypes alphabetically to build a canonical combo key
  const typesSorted = [hit.paranType1, hit.paranType2].sort();
  const comboKey = typesSorted.join("/");
  const comboMeaning = PARAN_COMBO_MEANING[comboKey] ?? "a subtle alignment";

  const lat = hit.latitude;
  const latDisplay = `${Math.abs(lat).toFixed(1)}°${lat >= 0 ? "N" : "S"}`;

  return (
    `At latitudes near ${latDisplay}, when ${hit.chartPoint1} is ${t1Display}, ` +
    `${hit.chartPoint2} is simultaneously ${t2Display}. ` +
    `This paran, exact within ${hit.orb.toFixed(2)}°, weaves together ${p1Meaning} with ${p2Meaning} ` +
    `through the dynamic of ${comboMeaning}.`
  );
}
