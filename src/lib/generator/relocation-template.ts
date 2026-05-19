// ─── Relocation Report Template ───────────────────────────────────────────────
//
// Builds a complete relocation report as a TipTap node array.
// Covers all 5 required sections: RELC-01 through RELC-05.
// Called by generateReport() in index.ts when reportType === "RELOCATION".

import type { GeneratorContext, AcgLine } from "./types";
import { resolveMacroContent } from "./resolver";
import {
  buildHeading,
  buildParagraph,
  buildChartBlockNode,
  buildMapBlockNode,
  buildLineCalloutNode,
  buildCityCalloutNode,
  buildPlanetTable,
  getAscendantRuler,
} from "./assembler";
import { pointToLineKm } from "@/lib/geo";
import { buildParanTable, generateParanNarrative } from "./paran-helpers";

// ─── Local Types ──────────────────────────────────────────────────────────────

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

interface CityCluster {
  label: string;
  cities: { name: string; country: string; population: number }[];
}

// ─── Constants ────────────────────────────────────────────────────────────────

const ZODIAC_ORDER = [
  "aries", "taurus", "gemini", "cancer", "leo", "virgo",
  "libra", "scorpio", "sagittarius", "capricorn", "aquarius", "pisces",
];

const SIGN_NAMES: Record<string, string> = {
  aries: "Aries", taurus: "Taurus", gemini: "Gemini", cancer: "Cancer",
  leo: "Leo", virgo: "Virgo", libra: "Libra", scorpio: "Scorpio",
  sagittarius: "Sagittarius", capricorn: "Capricorn", aquarius: "Aquarius",
  pisces: "Pisces",
};

const TRADITIONAL_PLANETS = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn"];
const REPORT_PLANET_ORDER = [
  "sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn",
  "uranus", "neptune", "pluto", "chiron", "north_node",
];
const ANGLE_PRIORITY = ["AC", "MC", "DC", "IC"]; // AC/MC first, DC/IC second

const MAX_RELOCATION_LINES = 7;
const RELOCATION_ORB_KM = 500;

const HOUSE_THEMES: Record<number, string> = {
  1: "identity and the body",
  2: "resources and values",
  3: "communication and local connections",
  4: "home and ancestry",
  5: "creativity and pleasure",
  6: "service and daily rhythms",
  7: "partnership and the other",
  8: "transformation and shared resources",
  9: "philosophy and expansion",
  10: "public life and vocation",
  11: "community and future visions",
  12: "the hidden realm and spiritual practice",
};

const ORDINALS: Record<number, string> = {
  1: "1st", 2: "2nd", 3: "3rd", 4: "4th", 5: "5th", 6: "6th",
  7: "7th", 8: "8th", 9: "9th", 10: "10th", 11: "11th", 12: "12th",
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Returns lowercase zodiac sign name from 0-360 ecliptic longitude. */
function getSignFromLongitude(longitude: number): string {
  return ZODIAC_ORDER[Math.floor(longitude / 30)] ?? "aries";
}

function displayName(value: string): string {
  if (value.toLowerCase() === "north_node") return "North Node";
  return value
    .replace(/_/g, " ")
    .split(" ")
    .map((part) => part ? part.charAt(0).toUpperCase() + part.slice(1).toLowerCase() : part)
    .join(" ");
}

function normalizedPlanetName(name: string): string {
  return name.toLowerCase().replace(/\s+/g, "_");
}

function findPosition(data: EphemerisData, name: string): EphemerisPosition | undefined {
  return data.positions.find((p) => p.name.toLowerCase() === name.toLowerCase());
}

function normalizeLongitude(longitude: number): number {
  const mod = longitude % 360;
  return mod < 0 ? mod + 360 : mod;
}

/** Calculates whole-sign house number (1-12) given planet longitude and ASC longitude. */
function getWholeSignHouse(longitude: number, ascLongitude: number): number {
  const ascSign = Math.floor(ascLongitude / 30);
  const planetSign = Math.floor(longitude / 30);
  let house = planetSign - ascSign + 1;
  if (house <= 0) house += 12;
  return house;
}

/** Returns true if the continuous ACG line passes within RELOCATION_ORB_KM of the given location. */
function isLineNearLocation(line: AcgLine, lat: number, lng: number): boolean {
  return pointToLineKm({ lat, lng }, line.coordinates) <= RELOCATION_ORB_KM;
}

/** Fetches cities near an ACG line or at a paran latitude. */
async function fetchCitiesNearLine(
  coordinates: [number, number][],
  queryType: "acg-line" | "paran",
  orbOrLat: number
): Promise<CityCluster[]> {
  try {
    const body =
      queryType === "acg-line"
        ? { queryType, coordinates, orb: orbOrLat }
        : { queryType: "paran", latitude: orbOrLat };

    const res = await fetch("/api/cities/near-line", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) return [];
    const data = await res.json() as { clusters?: CityCluster[] };
    return data.clusters ?? [];
  } catch {
    return [];
  }
}

/** Filters and sorts ACG lines for the relocation section. Traditional planets only; sorted by ANGLE_PRIORITY. */
function curateLines(lines: AcgLine[], nearRelocation: boolean): AcgLine[] {
  const filtered = lines.filter(line => {
    const planet = line.planet.toLowerCase();
    if (nearRelocation) {
      // Near relocation: traditional planets only
      return TRADITIONAL_PLANETS.includes(planet);
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    const aAngle = ANGLE_PRIORITY.indexOf(a.lineType.toUpperCase());
    const bAngle = ANGLE_PRIORITY.indexOf(b.lineType.toUpperCase());
    const aPriority = aAngle === -1 ? ANGLE_PRIORITY.length : aAngle;
    const bPriority = bAngle === -1 ? ANGLE_PRIORITY.length : bAngle;

    if (aPriority !== bPriority) return aPriority - bPriority;

    const aTraditional = TRADITIONAL_PLANETS.includes(a.planet.toLowerCase());
    const bTraditional = TRADITIONAL_PLANETS.includes(b.planet.toLowerCase());
    if (aTraditional !== bTraditional) return aTraditional ? -1 : 1;

    return 0;
  });

  return sorted.slice(0, MAX_RELOCATION_LINES);
}

/** Returns planets in angular houses (1, 4, 7, 10) for a given chart. */
function getAngularPlanets(data: EphemerisData): string[] {
  const angular = [1, 4, 7, 10];
  return data.positions
    .filter(p => angular.includes(getWholeSignHouse(p.longitude, data.houses.asc)))
    .map(p => p.name);
}

function buildBulletList(items: string[]): unknown {
  return {
    type: "bulletList",
    content: items.map((text) => ({
      type: "listItem",
      content: [{ type: "paragraph", content: [{ type: "text", text }] }],
    })),
  };
}

function getLocalAngleBullets(relocData: EphemerisData): string[] {
  const ascSign = getSignFromLongitude(relocData.houses.asc);
  const mcSign = getSignFromLongitude(relocData.houses.mc);
  const dcSign = getSignFromLongitude(normalizeLongitude(relocData.houses.asc + 180));
  const icSign = getSignFromLongitude(normalizeLongitude(relocData.houses.mc + 180));

  return [
    `Ascendant in ${SIGN_NAMES[ascSign] ?? ascSign}: the local body, pace, and first impression of life in this place.`,
    `Midheaven in ${SIGN_NAMES[mcSign] ?? mcSign}: the local public role, visibility, and vocation signal.`,
    `Descendant in ${SIGN_NAMES[dcSign] ?? dcSign}: the relationship field this place tends to emphasize.`,
    `IC in ${SIGN_NAMES[icSign] ?? icSign}: the private foundation, home feeling, and underworld of the location.`,
  ];
}

function buildHouseShiftSummary(
  natalData: EphemerisData,
  relocData: EphemerisData,
  allMacros: GeneratorContext["allMacros"],
  locationName: string
): unknown[] {
  const nodes: unknown[] = [];
  const placements = REPORT_PLANET_ORDER
    .map((planet) => findPosition(natalData, planet))
    .filter((pos): pos is EphemerisPosition => Boolean(pos));

  for (const natalPos of placements) {
    const planet = normalizedPlanetName(natalPos.name);
    const planetName = displayName(natalPos.name);
    const relocPos = findPosition(relocData, planet) ?? natalPos;
    const sign = getSignFromLongitude(natalPos.longitude);
    const signName = SIGN_NAMES[sign] ?? sign;
    const natalHouse = getWholeSignHouse(natalPos.longitude, natalData.houses.asc);
    const relocHouse = getWholeSignHouse(relocPos.longitude, relocData.houses.asc);
    const natalHouseLabel = ORDINALS[natalHouse] ?? `${natalHouse}th`;
    const relocHouseLabel = ORDINALS[relocHouse] ?? `${relocHouse}th`;
    const changed = natalHouse !== relocHouse;

    nodes.push(buildHeading(3, `${planetName}: ${natalHouseLabel} → ${relocHouseLabel} house`));
    nodes.push(...resolveMacroContent(planet, `house_${relocHouse}`, allMacros).content);
    nodes.push(buildParagraph(
      changed
        ? `In ${locationName}, ${planetName} in ${signName} moves from the natal ${natalHouseLabel} house of ${HOUSE_THEMES[natalHouse] ?? "this area of life"} into the local ${relocHouseLabel} house of ${HOUSE_THEMES[relocHouse] ?? "this area of life"}. The planet is the same; the room it speaks from changes.`
        : `In ${locationName}, ${planetName} in ${signName} remains in the ${relocHouseLabel} house of ${HOUSE_THEMES[relocHouse] ?? "this area of life"}. This is continuity rather than reorientation — the relocation reinforces a natal emphasis instead of moving it elsewhere.`
    ));
  }

  return nodes;
}

function getHouseShiftHighlights(natalData: EphemerisData, relocData: EphemerisData): string[] {
  return REPORT_PLANET_ORDER
    .map((planet) => findPosition(natalData, planet))
    .filter((pos): pos is EphemerisPosition => Boolean(pos))
    .map((pos) => {
      const relocPos = findPosition(relocData, normalizedPlanetName(pos.name)) ?? pos;
      const natalHouse = getWholeSignHouse(pos.longitude, natalData.houses.asc);
      const relocHouse = getWholeSignHouse(relocPos.longitude, relocData.houses.asc);
      return {
        planet: displayName(pos.name),
        natalHouse,
        relocHouse,
        changed: natalHouse !== relocHouse,
      };
    })
    .filter((shift) => shift.changed)
    .slice(0, 5)
    .map((shift) => `${shift.planet}: ${ORDINALS[shift.natalHouse]} → ${ORDINALS[shift.relocHouse]} house`);
}


// ─── Main Template Function ───────────────────────────────────────────────────

/**
 * Builds a complete relocation report as a TipTap node array.
 * Covers RELC-01 through RELC-05.
 *
 * @param context - Populated GeneratorContext from generateReport()
 * @returns Promise<unknown[]> — array of TipTap nodes
 */
export async function relocationTemplate(context: GeneratorContext): Promise<unknown[]> {
  const { personName, personId, chartDataAt, chartData, acgLines, allMacros, location } = context;

  if (!location?.name || !Number.isFinite(location.lat) || !Number.isFinite(location.lng)) {
    throw new Error("Relocation reports require a saved location before generation.");
  }
  const loc = location;

  const natalData = chartData as EphemerisData;
  const nodes: unknown[] = [];

  // ── Fetch person record for birthDatetime ──
  let personBirthDatetime: string | null = null;
  try {
    const personRes = await fetch(`/api/people/${context.personId}`);
    if (personRes.ok) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const personRecord: any = await personRes.json();
      personBirthDatetime = personRecord?.birthDatetime ?? null;
    }
  } catch {
    // graceful fallback — birthDatetime unavailable
  }

  // ── Fetch relocated chart ──
  let relocatedData: EphemerisData | null = null;
  if (personBirthDatetime) {
    try {
      const relocRes = await fetch("/api/charts/calculate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          birthUTC: personBirthDatetime,
          lat: loc.lat,
          lng: loc.lng,
        }),
      });
      if (relocRes.ok) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const relocJson: any = await relocRes.json();
        relocatedData = relocJson?.chartData ?? null;
      }
    } catch {
      // graceful fallback — use natal data
    }
  }

  // Use natal data as fallback when relocated chart unavailable
  const relocData: EphemerisData = relocatedData ?? natalData;
  const relocCalculationFailed = relocatedData === null;

  // ── Derive natal core signs ──
  const natalAsc = natalData.houses.asc;
  const natalAscSign = getSignFromLongitude(natalAsc);
  const natalAscRuler = getAscendantRuler(natalAscSign);

  // ── Derive relocated core signs ──
  const relocAsc = relocData.houses.asc;
  const relocAscSign = getSignFromLongitude(relocAsc);
  const relocAscRuler = getAscendantRuler(relocAscSign);
  const relocRulerDisplayName = relocAscRuler.charAt(0).toUpperCase() + relocAscRuler.slice(1);
  const relocMcSign = getSignFromLongitude(relocData.houses.mc);
  const relocMcRuler = getAscendantRuler(relocMcSign);
  const relocMcRulerDisplayName = displayName(relocMcRuler);

  // ── Planet positions ──
  const sunPos = natalData.positions.find(p => p.name.toLowerCase() === "sun");
  const moonPos = natalData.positions.find(p => p.name.toLowerCase() === "moon");

  // ── TITLE + CHARTS ──
  nodes.push(buildHeading(1, `Relocation Report: ${personName} in ${loc.name}`));
  nodes.push(buildChartBlockNode({ personId, chartDataAt, chartLabel: personName }));
  nodes.push(buildHeading(2, "Birth Chart"));
  nodes.push(buildPlanetTable(chartData));

  // Relocated chart block — pass birthDatetime and location coords so ChartBlock renders the relocated wheel
  nodes.push(buildChartBlockNode({
    personId,
    chartBirthUTC: personBirthDatetime ?? undefined,
    chartLat: loc.lat,
    chartLng: loc.lng,
    chartLabel: `${personName} in ${loc.name}`,
  }));
  nodes.push(buildHeading(2, "Relocated Chart"));
  nodes.push(buildPlanetTable(relocatedData ?? chartData));

  if (relocCalculationFailed) {
    nodes.push(buildParagraph(
      "Note: The relocated chart could not be calculated for this location. The natal chart data is shown as a reference. Some sections below may reflect natal placements rather than relocated ones."
    ));
  }

  // ── RELC-01: INTRO (place-first) ──
  nodes.push(buildHeading(2, `${loc.name}: What Changes`));
  nodes.push(buildParagraph(
    `A relocation chart uses the same birth moment as your natal chart — the planets remain in the same signs and degrees. What changes is the location of the calculation. When you move, the sky is reoriented around your new horizon, shifting the house cusps and angles. The Ascendant, Midheaven, and all twelve house positions recalculate for ${loc.name}, giving the same birth sky a different frame.`
  ));

  const ascChanged = natalAscSign !== relocAscSign;
  if (ascChanged) {
    nodes.push(buildParagraph(
      `In ${loc.name}, your rising sign shifts from ${SIGN_NAMES[natalAscSign] ?? natalAscSign} to ${SIGN_NAMES[relocAscSign] ?? relocAscSign}. This is one of the most significant changes a relocation can produce — the face you present to the world, your instinctive orientation, and the themes of your chart ruler all shift with it.`
    ));
  } else {
    nodes.push(buildParagraph(
      `Your rising sign remains in ${SIGN_NAMES[relocAscSign] ?? relocAscSign} in ${loc.name} — the same sign as your natal chart. The Ascendant degree will have shifted, adjusting how the houses fall, but the fundamental quality of your self-presentation stays consistent with what you carry from home.`
    ));
  }

  // ── RELC-02: CORE ORIENTATION (relocated) ──
  nodes.push(buildHeading(2, `Your Orientation in ${loc.name}`));

  if (ascChanged) {
    nodes.push(buildHeading(3, `Relocated Rising: ${SIGN_NAMES[relocAscSign] ?? relocAscSign}`));
    const ascResolved = resolveMacroContent(relocAscSign, "rising", allMacros);
    nodes.push(...ascResolved.content);
  } else {
    nodes.push(buildParagraph(
      `Your rising sign remains ${SIGN_NAMES[relocAscSign] ?? relocAscSign} in ${loc.name}, as it is natally. The qualities of ${SIGN_NAMES[relocAscSign] ?? relocAscSign} rising continue to shape how you move through the world here — the context shifts, but the essential orientation does not.`
    ));
  }

  const rulerChanged = natalAscRuler !== relocAscRuler;
  if (rulerChanged) {
    nodes.push(buildHeading(3, `${relocRulerDisplayName} as Local Chart Ruler`));
    const rulerResolved = resolveMacroContent(relocAscRuler, "chart_ruler", allMacros);
    nodes.push(...rulerResolved.content);
  }

  // Sun house shift
  if (sunPos) {
    const sunNatalHouse = getWholeSignHouse(sunPos.longitude, natalAsc);
    const sunRelocHouse = getWholeSignHouse(sunPos.longitude, relocAsc);

    if (sunNatalHouse !== sunRelocHouse) {
      nodes.push(buildHeading(3, `Sun: ${ORDINALS[sunNatalHouse] ?? sunNatalHouse + "th"} to ${ORDINALS[sunRelocHouse] ?? sunRelocHouse + "th"} House`));
      const fromTheme = HOUSE_THEMES[sunNatalHouse] ?? "this area of life";
      const toTheme = HOUSE_THEMES[sunRelocHouse] ?? "this area of life";
      nodes.push(buildParagraph(
        `In ${loc.name}, your Sun moves from the ${ORDINALS[sunNatalHouse] ?? sunNatalHouse + "th"} house of ${fromTheme} into the ${ORDINALS[sunRelocHouse] ?? sunRelocHouse + "th"} house of ${toTheme}. Your core identity and creative vitality find a different stage here — the essential Sun energy remains, but the domain in which it shines shifts considerably.`
      ));
    } else {
      nodes.push(buildParagraph(
        `Your Sun remains in the ${ORDINALS[sunNatalHouse] ?? sunNatalHouse + "th"} house in ${loc.name}, as it is natally. The domain where your core identity expresses itself does not change with this relocation.`
      ));
    }
  }

  // Moon house shift
  if (moonPos) {
    const moonNatalHouse = getWholeSignHouse(moonPos.longitude, natalAsc);
    const moonRelocHouse = getWholeSignHouse(moonPos.longitude, relocAsc);

    if (moonNatalHouse !== moonRelocHouse) {
      nodes.push(buildHeading(3, `Moon: ${ORDINALS[moonNatalHouse] ?? moonNatalHouse + "th"} to ${ORDINALS[moonRelocHouse] ?? moonRelocHouse + "th"} House`));
      const fromTheme = HOUSE_THEMES[moonNatalHouse] ?? "this area of life";
      const toTheme = HOUSE_THEMES[moonRelocHouse] ?? "this area of life";
      nodes.push(buildParagraph(
        `Your Moon moves from the ${ORDINALS[moonNatalHouse] ?? moonNatalHouse + "th"} house of ${fromTheme} to the ${ORDINALS[moonRelocHouse] ?? moonRelocHouse + "th"} house of ${toTheme} in ${loc.name}. Where you find emotional nourishment and what makes you feel held shifts with this change in location — the Moon's needs find a new context here.`
      ));
    } else {
      nodes.push(buildParagraph(
        `Your Moon remains in the ${ORDINALS[moonNatalHouse] ?? moonNatalHouse + "th"} house in ${loc.name}, as it is natally. Your emotional needs and the domain where you seek nourishment remain consistent in this location.`
      ));
    }
  }

  // ── RELC-03: LOCAL ANGLES + FULL HOUSE SHIFTS ──
  nodes.push(buildHeading(2, `Local Angles in ${loc.name}`));
  nodes.push(buildParagraph(
    `The relocated angles describe how this place frames the same birth sky. In ${loc.name}, the Ascendant, Midheaven, Descendant, and IC become the local cross of embodiment, vocation, partnership, and home.`
  ));
  nodes.push(buildBulletList(getLocalAngleBullets(relocData)));
  nodes.push(buildHeading(3, `${relocMcRulerDisplayName} as Local Midheaven Ruler`));
  nodes.push(...resolveMacroContent(relocMcRuler, "mc_ruler", allMacros).content);
  nodes.push(buildParagraph(
    `With the relocated Midheaven in ${SIGN_NAMES[relocMcSign] ?? relocMcSign}, ${relocMcRulerDisplayName} becomes a key planet for how vocation, reputation, and public visibility organize themselves in ${loc.name}.`
  ));

  nodes.push(buildHeading(2, `Planetary House Shifts in ${loc.name}`));
  nodes.push(buildParagraph(
    `Because relocation changes the angles and houses rather than the planets' zodiacal degrees, the most concrete interpretive layer is where each planet moves by house. This is the part of the report that names what becomes foregrounded, backgrounded, or rerouted in ${loc.name}.`
  ));
  nodes.push(...buildHouseShiftSummary(natalData, relocData, allMacros, loc.name));

  // ── RELC-04: ACG NEAR RELOCATION (Astro Gold structure) ──
  nodes.push(buildHeading(2, `Astrocartography Near ${loc.name}`));
  nodes.push(buildParagraph(
    `The map below shows the planetary lines active near ${loc.name}. These are the places where specific planets rise, set, culminate, or cross the nadir — lines that pass through or close to the city, creating a local astrological field that colors daily life in this place.`
  ));

  nodes.push(buildMapBlockNode({
    personId,
    variant: "regional",
    chartLabel: personName,
    center: [loc.lng, loc.lat],
    zoom: 5,
    acgLines,
  }));

  // Filter lines near relocation and fetch cities in parallel
  const nearRelocationLines = curateLines(
    acgLines.filter(line => isLineNearLocation(line, loc.lat, loc.lng)),
    true
  );

  if (nearRelocationLines.length > 0) {
    nodes.push(buildHeading(3, "Planets on Angles"));

    const cityResults = await Promise.all(
      nearRelocationLines.map(line => fetchCitiesNearLine(line.coordinates, "acg-line", 220))
    );

    for (let i = 0; i < nearRelocationLines.length; i++) {
      const line = nearRelocationLines[i];
      const clusters = cityResults[i];
      const resolved = resolveMacroContent(line.planet, line.lineType.toLowerCase(), allMacros);
      const cityNames = clusters.flatMap(c => c.cities.map(ci => ci.name)).slice(0, 5).join(", ");

      nodes.push(buildLineCalloutNode({
        planet: line.planet,
        lineType: line.lineType,
        cities: cityNames || "—",
        content: resolved.content,
        collapsed: false,
      }));
    }
  } else {
    nodes.push(buildParagraph(
      `No major planetary lines pass directly through the ${loc.name} region. The astrocartographic field here is relatively quiet — this can indicate a place that is neutral and restful rather than activating, which has its own value depending on what you are seeking.`
    ));
  }

  // ── Parans Section ──
  if (context.paranHits && context.paranHits.length > 0) {
    // Filter parans near the relocation latitude (within 5 degrees)
    const nearbyParans = context.paranHits.filter(
      (h) => Math.abs(h.latitude - loc.lat) <= 5
    );

    nodes.push(buildHeading(3, `Parans Near ${loc.name}`));

    if (nearbyParans.length > 0) {
      nodes.push(buildParagraph(
        `At the latitude of ${loc.name} (~${Math.abs(Math.round(loc.lat))}° ${loc.lat >= 0 ? "N" : "S"}), the following paran contacts are active.`
      ));
      nodes.push(buildParanTable(nearbyParans));

      for (const hit of nearbyParans.slice(0, 8)) {
        nodes.push(buildParagraph(generateParanNarrative(hit)));
      }
    } else {
      nodes.push(buildParagraph(
        `No paran contacts fall within 5° of ${loc.name}'s latitude. Paran relationships are latitude-specific and vary across the globe.`
      ));
    }
  } else {
    nodes.push(buildHeading(3, `Parans Near ${loc.name}`));
    nodes.push(buildParagraph(
      "No paran contacts have been calculated for this chart. Calculate parans from the chart settings to include paran analysis."
    ));
  }

  // ── RELC-05: COMPARISON / SYNTHESIS ──
  nodes.push(buildHeading(2, `How ${loc.name} Shifts Your Emphasis`));

  const natalAngular = getAngularPlanets(natalData);
  const relocAngular = getAngularPlanets(relocData);

  const newlyAngular = relocAngular.filter(p => !natalAngular.includes(p));
  const noLongerAngular = natalAngular.filter(p => !relocAngular.includes(p));

  // Asc/ruler comparison paragraph
  if (ascChanged) {
    const natalRulerDisplay = natalAscRuler.charAt(0).toUpperCase() + natalAscRuler.slice(1);
    nodes.push(buildParagraph(
      `Natally, your Ascendant in ${SIGN_NAMES[natalAscSign] ?? natalAscSign} gives ${natalRulerDisplay} rulership over the chart — themes of ${HOUSE_THEMES[1] ?? "identity"} run through the lens of ${SIGN_NAMES[natalAscSign] ?? natalAscSign}. In ${loc.name}, the rising sign shifts to ${SIGN_NAMES[relocAscSign] ?? relocAscSign}, placing ${relocRulerDisplayName} in the chart-ruling position and reorienting the entire house framework around a different set of qualities.`
    ));
  } else {
    nodes.push(buildParagraph(
      `Your Ascendant remains in ${SIGN_NAMES[relocAscSign] ?? relocAscSign} in ${loc.name}, maintaining ${relocRulerDisplayName} as your chart ruler. While the house framework shifts with the new location, the essential lens through which your chart reads the world stays consistent.`
    ));
  }

  const houseShiftHighlights = getHouseShiftHighlights(natalData, relocData);
  if (houseShiftHighlights.length > 0) {
    nodes.push(buildHeading(3, "Most Concrete House Shifts"));
    nodes.push(buildBulletList(houseShiftHighlights));
  }

  // Newly angular planets
  if (newlyAngular.length > 0) {
    nodes.push(buildHeading(3, "Planets Becoming Angular"));
    for (const planet of newlyAngular) {
      const pos = findPosition(relocData, normalizedPlanetName(planet));
      const house = pos ? getWholeSignHouse(pos.longitude, relocData.houses.asc) : null;
      const houseLabel = house ? ORDINALS[house] ?? `${house}th` : "angular";
      nodes.push(buildParagraph(
        `In ${loc.name}, ${displayName(planet)} becomes angular in the ${houseLabel} house. Angular planets are amplified in daily experience: they become more visible, more available, and harder to leave in the background.`
      ));
      if (house) nodes.push(...resolveMacroContent(normalizedPlanetName(planet), `house_${house}`, allMacros).content);
    }
  }

  if (noLongerAngular.length > 0) {
    nodes.push(buildHeading(3, "Planets Moving Out of Angular Emphasis"));
    for (const planet of noLongerAngular) {
      const pos = findPosition(relocData, normalizedPlanetName(planet));
      const house = pos ? getWholeSignHouse(pos.longitude, relocData.houses.asc) : null;
      const houseLabel = house ? ORDINALS[house] ?? `${house}th` : "non-angular";
      nodes.push(buildParagraph(
        `Conversely, ${displayName(planet)} moves out of an angular house and into the ${houseLabel} house in ${loc.name}. The planet is still present, but it becomes more contextual, interior, or specialized rather than defining the surface of the place.`
      ));
    }
  }

  if (newlyAngular.length === 0 && noLongerAngular.length === 0) {
    nodes.push(buildParagraph(
      `The angular planets remain largely consistent between your natal and relocated charts for ${loc.name}. The most notable shifts are in how the houses distribute across signs, rather than which planets occupy the power positions.`
    ));
  }

  // ── RELC-05: CLOSING SYNTHESIS ──
  nodes.push(buildHeading(2, "Putting It Together"));

  const acgSummary = nearRelocationLines.length > 0
    ? `the ${nearRelocationLines.map(l => `${l.planet} ${l.lineType}`).slice(0, 3).join(", ")} ${nearRelocationLines.length === 1 ? "line runs" : "lines run"} through the region`
    : "no major planetary lines pass directly through the area";

  nodes.push(buildParagraph(
    `${loc.name} offers a particular reconfiguration of your natal chart. The Ascendant in ${SIGN_NAMES[relocAscSign] ?? relocAscSign} shapes the local frame, ${ascChanged ? `a change from your natal ${SIGN_NAMES[natalAscSign] ?? natalAscSign} rising` : "consistent with your natal rising"}${newlyAngular.length > 0 ? `, and ${newlyAngular.slice(0, 2).join(" and ")} ${newlyAngular.length === 1 ? "moves" : "move"} into angular emphasis` : ""}. On the astrocartographic level, ${acgSummary} — bringing that planetary energy into the local field.`
  ));

  nodes.push(buildParagraph(
    "A relocation chart is one lens among many. It shows potential — the astrological weather of a place — but does not determine what you will experience there. The practitioner's role is to weave these threads together with the specific questions, timing, and context a person brings. Use this report as a starting point for that conversation, not a conclusion."
  ));

  return nodes;
}
