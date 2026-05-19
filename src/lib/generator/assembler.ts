// ─── Assembler: TipTap Node Builders ─────────────────────────────────────────
//
// Provides reusable functions for building every type of TipTap node the
// generated report needs. This module is deliberately separate from
// SlashCommand.tsx (a UI component) even though some logic is shared.

// ─── Traditional Rulership Table ──────────────────────────────────────────────

export const TRADITIONAL_RULERS: Record<string, string[]> = {
  sun: ["leo"],
  moon: ["cancer"],
  mercury: ["gemini", "virgo"],
  venus: ["taurus", "libra"],
  mars: ["aries", "scorpio"],
  jupiter: ["sagittarius", "pisces"],
  saturn: ["capricorn", "aquarius"],
};

// ─── Chart Data Adapter ───────────────────────────────────────────────────────

/**
 * Returns the traditional planetary ruler for the given ascendant sign.
 * Uses classical rulership (e.g. saturn for aquarius, not uranus).
 * Falls back to "sun" for unrecognized signs.
 */
export function getAscendantRuler(ascSign: string): string {
  const sign = ascSign.toLowerCase();
  return (
    Object.entries(TRADITIONAL_RULERS).find(([, signs]) =>
      signs.includes(sign)
    )?.[0] ?? "sun"
  );
}

// ─── Primitive Node Builders ──────────────────────────────────────────────────

export function buildHeading(level: number, text: string): unknown {
  return {
    type: "heading",
    attrs: { level },
    content: [{ type: "text", text }],
  };
}

export function buildParagraph(text: string): unknown {
  return {
    type: "paragraph",
    content: [{ type: "text", text }],
  };
}

// ─── Block Node Builders ──────────────────────────────────────────────────────

export function buildChartBlockNode(opts: {
  personId: string;
  chartContextId?: string | null;
  chartDataAt?: string | null;
  chartBirthUTC?: string | null;
  chartLat?: number | null;
  chartLng?: number | null;
  chartLabel?: string;
  caption?: string;
}): unknown {
  return {
    type: "chartBlock",
    attrs: {
      personId: opts.personId,
      chartContextId: opts.chartContextId ?? null,
      chartDataAt: opts.chartDataAt ?? null,
      chartBirthUTC: opts.chartBirthUTC ?? null,
      chartLat: opts.chartLat ?? null,
      chartLng: opts.chartLng ?? null,
      chartLabel: opts.chartLabel ?? "",
      caption: opts.caption ?? "",
    },
  };
}

export function buildBiwheelBlockNode(opts: {
  personId: string;
  personName?: string | null;
  label?: string | null;
  momentUTC?: string | null;
  timezone?: string | null;
  location?: { lat: number; lng: number; name: string } | null;
  svg?: string | null;
}): unknown {
  return {
    type: "biwheelBlock",
    attrs: {
      personId: opts.personId,
      personName: opts.personName ?? null,
      label: opts.label ?? null,
      momentUTC: opts.momentUTC ?? null,
      timezone: opts.timezone ?? null,
      location: opts.location ?? null,
      svg: opts.svg ?? null,
    },
  };
}

export function buildMapBlockNode(opts: {
  personId: string;
  variant?: "regional" | "world";
  chartContextId?: string | null;
  chartLabel?: string;
  caption?: string;
  /** Coordinates to center the map viewport on. Format: [lng, lat]. */
  center?: [number, number];
  /** Zoom level override. Defaults: world=1.5, regional=5. */
  zoom?: number;
  /** ACG lines to pre-populate the map (all visible by default). */
  acgLines?: unknown[];
}): unknown {
  const variant = opts.variant ?? "world";

  // Default center and zoom by variant, overridden by caller
  const defaultCenter: [number, number] = variant === "world" ? [0, 20] : [0, 30];
  const defaultZoom = variant === "world" ? 1.5 : 5;

  const center = opts.center ?? defaultCenter;
  const zoom = opts.zoom ?? defaultZoom;

  return {
    type: "mapBlock",
    attrs: {
      personId: opts.personId,
      variant,
      caption: opts.caption ?? "",
      chartContextId: opts.chartContextId ?? null,
      chartLabel: opts.chartLabel ?? "",
      mapState: {
        variant,
        viewport: { center, zoom, bearing: 0, pitch: 0 },
        lines: opts.acgLines ?? [],
        style: { baseStyle: "dataviz-dark", lineOpacity: 0.6 },
        staticImage: null,
      },
    },
  };
}

export function buildLineCalloutNode(opts: {
  planet: string;
  lineType: string;
  cities: string;
  content?: unknown[];
  collapsed?: boolean;
}): unknown {
  // CRITICAL: lineCallout has content: 'block+' — never allow empty content array
  const content =
    opts.content && opts.content.length > 0
      ? opts.content
      : [{ type: "paragraph", content: [{ type: "text", text: "" }] }];

  return {
    type: "lineCallout",
    attrs: {
      planet: opts.planet,
      lineType: opts.lineType,
      cities: opts.cities,
      collapsed: opts.collapsed ?? false,
    },
    content,
  };
}

export function buildCityCalloutNode(opts: {
  cities: unknown[];
  lineLabel: string;
  lineType: string;
}): unknown {
  return {
    type: "cityCallout",
    attrs: {
      cities: opts.cities,
      lineLabel: opts.lineLabel,
      lineType: opts.lineType,
    },
    content: [],
  };
}

// ─── Table Helpers (mirrored from SlashCommand.tsx) ───────────────────────────

const PLANET_SYMBOLS: Record<string, string> = {
  sun: "☉", moon: "☽", mercury: "☿", venus: "♀", mars: "♂",
  jupiter: "♃", saturn: "♄", uranus: "♅", neptune: "♆", pluto: "⯓",
  north_node: "☊", chiron: "⚷",
};

const SIGN_NAMES: Record<string, string> = {
  aries: "Aries", taurus: "Taurus", gemini: "Gemini", cancer: "Cancer",
  leo: "Leo", virgo: "Virgo", libra: "Libra", scorpio: "Scorpio",
  sagittarius: "Sagittarius", capricorn: "Capricorn", aquarius: "Aquarius",
  pisces: "Pisces",
};

const ZODIAC_ORDER = [
  "aries", "taurus", "gemini", "cancer", "leo", "virgo",
  "libra", "scorpio", "sagittarius", "capricorn", "aquarius", "pisces",
];

function planetDisplayName(name: string): string {
  if (name === "north_node") return "North Node";
  return name.charAt(0).toUpperCase() + name.slice(1);
}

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

function longitudeToSign(longitude: number) {
  const signIndex = Math.floor(longitude / 30);
  const degInSign = longitude - signIndex * 30;
  const degree = Math.floor(degInSign);
  const minute = Math.floor((degInSign - degree) * 60);
  return {
    sign: ZODIAC_ORDER[signIndex] || "aries",
    degree,
    minute,
  };
}

export function getWholeSignHouse(longitude: number, ascLongitude: number) {
  const ascSign = Math.floor(ascLongitude / 30);
  const planetSign = Math.floor(longitude / 30);
  let house = planetSign - ascSign + 1;
  if (house <= 0) house += 12;
  return house;
}

interface EphemerisPosition {
  name: string;
  longitude: number;
  speed: number;
  retrograde: boolean;
}

interface EphemerisData {
  positions: EphemerisPosition[];
  houses: { cusps: number[]; asc: number; mc: number };
}

function isEphemerisData(data: unknown): data is EphemerisData {
  if (!data || typeof data !== "object") return false;
  const d = data as Record<string, unknown>;
  return Array.isArray(d.positions) && d.houses != null;
}

const FALLBACK_PARAGRAPH = {
  type: "paragraph",
  content: [{ type: "text", text: "Chart data unavailable" }],
};

/**
 * Builds a TipTap table node showing planet positions.
 * Mirrors buildPlanetTableContent from SlashCommand.tsx.
 * Accepts the raw chartData shape returned by /api/people/[id]/chart-data.
 */
export function buildPlanetTable(chartData: unknown): unknown {
  if (!isEphemerisData(chartData)) return FALLBACK_PARAGRAPH;

  const { positions, houses } = chartData;

  const headerRow = {
    type: "tableRow",
    content: [
      headerCell("Planet"),
      headerCell("Sign"),
      headerCell("Degree"),
      headerCell("House"),
    ],
  };

  // Ascendant row — always House 1, no retrograde, derived from houses.asc longitude
  const ascPos = longitudeToSign(houses.asc);
  const ascRow = {
    type: "tableRow",
    content: [
      cell("Asc"),
      cell(SIGN_NAMES[ascPos.sign] || ascPos.sign),
      cell(`${ascPos.degree}°${String(ascPos.minute).padStart(2, "0")}'`),
      cell("1"),
    ],
  };

  const rows = positions.map((p) => {
    const { sign, degree, minute } = longitudeToSign(p.longitude);
    const house = getWholeSignHouse(p.longitude, houses.asc);
    const nameKey = p.name.toLowerCase().replace(" ", "_");

    return {
      type: "tableRow",
      content: [
        cell(`${PLANET_SYMBOLS[nameKey] || ""} ${p.name}${p.retrograde ? " ℞" : ""}`),
        cell(SIGN_NAMES[sign] || sign),
        cell(`${degree}°${String(minute).padStart(2, "0")}'`),
        cell(String(house)),
      ],
    };
  });

  return {
    type: "table",
    content: [headerRow, ascRow, ...rows],
  };
}

// ─── Essential Dignities Table ────────────────────────────────────────────────

// These tables mirror the logic from SlashCommand.tsx calculateDignities()

const EXALTATIONS: Record<string, string> = {
  sun: "aries", moon: "taurus", mercury: "virgo",
  venus: "pisces", mars: "capricorn", jupiter: "cancer", saturn: "libra",
};

const DETRIMENTS: Record<string, string[]> = {
  sun: ["aquarius"], moon: ["capricorn"], mercury: ["sagittarius", "pisces"],
  venus: ["aries", "scorpio"], mars: ["taurus", "libra"],
  jupiter: ["gemini", "virgo"], saturn: ["cancer", "leo"],
};

const FALLS: Record<string, string> = {
  sun: "libra", moon: "scorpio", mercury: "pisces",
  venus: "virgo", mars: "cancer", jupiter: "capricorn", saturn: "aries",
};

const TRIPLICITIES_DAY: Record<string, string> = {
  aries: "sun", leo: "sun", sagittarius: "sun",
  taurus: "venus", virgo: "venus", capricorn: "venus",
  gemini: "saturn", libra: "saturn", aquarius: "saturn",
  cancer: "venus", scorpio: "venus", pisces: "venus",
};

const TRIPLICITIES_NIGHT: Record<string, string> = {
  aries: "jupiter", leo: "jupiter", sagittarius: "jupiter",
  taurus: "moon", virgo: "moon", capricorn: "moon",
  gemini: "mercury", libra: "mercury", aquarius: "mercury",
  cancer: "mars", scorpio: "mars", pisces: "mars",
};

const TERMS: Record<string, [number, string][]> = {
  aries:       [[6,"jupiter"],[12,"venus"],[20,"mercury"],[25,"mars"],[30,"saturn"]],
  taurus:      [[8,"venus"],[14,"mercury"],[22,"jupiter"],[27,"saturn"],[30,"mars"]],
  gemini:      [[6,"mercury"],[12,"jupiter"],[17,"venus"],[24,"mars"],[30,"saturn"]],
  cancer:      [[7,"mars"],[13,"venus"],[19,"mercury"],[26,"jupiter"],[30,"saturn"]],
  leo:         [[6,"jupiter"],[11,"venus"],[18,"saturn"],[24,"mercury"],[30,"mars"]],
  virgo:       [[7,"mercury"],[17,"venus"],[21,"jupiter"],[28,"mars"],[30,"saturn"]],
  libra:       [[6,"saturn"],[14,"mercury"],[21,"jupiter"],[28,"venus"],[30,"mars"]],
  scorpio:     [[7,"mars"],[11,"venus"],[19,"mercury"],[24,"jupiter"],[30,"saturn"]],
  sagittarius: [[12,"jupiter"],[17,"venus"],[21,"mercury"],[26,"saturn"],[30,"mars"]],
  capricorn:   [[7,"mercury"],[14,"jupiter"],[22,"venus"],[26,"saturn"],[30,"mars"]],
  aquarius:    [[7,"mercury"],[13,"venus"],[20,"jupiter"],[25,"mars"],[30,"saturn"]],
  pisces:      [[12,"venus"],[16,"jupiter"],[19,"mercury"],[28,"mars"],[30,"saturn"]],
};

const FACE_SEQUENCE = ["mars","sun","venus","mercury","moon","saturn","jupiter"];

function getFaceRuler(signIndex: number, degree: number): string {
  const decan = Math.floor(degree / 10);
  const absoluteDecan = signIndex * 3 + decan;
  return FACE_SEQUENCE[absoluteDecan % 7];
}

function getTermRuler(sign: string, degree: number): string {
  const terms = TERMS[sign];
  if (!terms) return "";
  for (const [endDeg, ruler] of terms) {
    if (degree < endDeg) return ruler;
  }
  return terms[terms.length - 1][1];
}

function isDayChart(data: EphemerisData): boolean {
  const sun = data.positions.find((p) => p.name.toLowerCase() === "sun");
  if (!sun) return true;
  const house = getWholeSignHouse(sun.longitude, data.houses.asc);
  return house >= 7;
}

const DIGNITY_PLANETS = ["moon","sun","mercury","venus","mars","jupiter","saturn"];

/**
 * Builds a TipTap table node showing essential dignities.
 * Mirrors buildDignitiesTableContent from SlashCommand.tsx.
 */
export function buildDignitiesTable(chartData: unknown): unknown {
  if (!isEphemerisData(chartData)) return FALLBACK_PARAGRAPH;

  const dayChart = isDayChart(chartData);
  const tripTable = dayChart ? TRIPLICITIES_DAY : TRIPLICITIES_NIGHT;

  const rows = DIGNITY_PLANETS.map((planetName) => {
    const pos = chartData.positions.find(
      (p) => p.name.toLowerCase() === planetName
    );
    if (!pos) return null;

    const { sign, degree } = longitudeToSign(pos.longitude);
    const signIndex = ZODIAC_ORDER.indexOf(sign);

    const isRuler = (TRADITIONAL_RULERS[planetName] || []).includes(sign);
    const isExalt = EXALTATIONS[planetName] === sign;
    const tripRuler = tripTable[sign] || "";
    const isTrip = tripRuler === planetName;
    const termRuler = getTermRuler(sign, degree);
    const isTerm = termRuler === planetName;
    const faceRuler = getFaceRuler(signIndex, degree);
    const isFace = faceRuler === planetName;
    const isDetri = (DETRIMENTS[planetName] || []).includes(sign);
    const isFall = FALLS[planetName] === sign;

    let score = 0;
    if (isRuler) score += 5;
    if (isExalt) score += 4;
    if (isTrip) score += 3;
    if (isTerm) score += 2;
    if (isFace) score += 1;
    if (isDetri) score -= 5;
    if (isFall) score -= 4;

    const rulerOf =
      Object.entries(TRADITIONAL_RULERS).find(([, signs]) => signs.includes(sign))?.[0] || "";
    const exaltOf =
      Object.entries(EXALTATIONS).find(([, s]) => s === sign)?.[0] || "";
    const detriOf =
      Object.entries(DETRIMENTS).find(([, signs]) => signs.includes(sign))?.[0] || "";
    const fallOf =
      Object.entries(FALLS).find(([, s]) => s === sign)?.[0] || "";

    return {
      planet: planetName,
      ruler: PLANET_SYMBOLS[rulerOf] || "—",
      exalt: PLANET_SYMBOLS[exaltOf] || "—",
      trip: PLANET_SYMBOLS[tripRuler] || "—",
      term: PLANET_SYMBOLS[termRuler] || "—",
      face: PLANET_SYMBOLS[faceRuler] || "—",
      detri: PLANET_SYMBOLS[detriOf] || "—",
      fall: PLANET_SYMBOLS[fallOf] || "—",
      score,
    };
  }).filter((r): r is NonNullable<typeof r> => r !== null);

  const headerRow = {
    type: "tableRow",
    content: [
      "Point", "Ruler", "Exalt", "Trip", "Term", "Face", "Detri", "Fall", "Score",
    ].map((t) => headerCell(t)),
  };

  const bodyRows = rows.map((r) => ({
    type: "tableRow",
    content: [
      cell(`${PLANET_SYMBOLS[r.planet] || ""} ${planetDisplayName(r.planet)}`),
      cell(r.ruler),
      cell(r.exalt),
      cell(r.trip),
      cell(r.term),
      cell(r.face),
      cell(r.detri),
      cell(r.fall),
      cell(r.score >= 0 ? `+${r.score}` : String(r.score)),
    ],
  }));

  return {
    type: "table",
    content: [headerRow, ...bodyRows],
  };
}
