// ─── Natal Report Template ────────────────────────────────────────────────────
//
// Builds a complete natal report as a TipTap node array.
// Covers all 6 required sections: NATL-01 through NATL-06.
// Called by generateReport() in index.ts when reportType === "NATAL".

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
  buildDignitiesTable,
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

interface EphemerisAspect {
  planet1?: string;
  planet2?: string;
  planetA?: string;
  planetB?: string;
  type: string;
  orb: number;
  applying?: boolean;
}

interface EphemerisData {
  positions: EphemerisPosition[];
  houses: { cusps: number[]; asc: number; mc: number };
  aspects?: EphemerisAspect[];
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

const ORDINALS: Record<number, string> = {
  1: "1st", 2: "2nd", 3: "3rd", 4: "4th", 5: "5th", 6: "6th",
  7: "7th", 8: "8th", 9: "9th", 10: "10th", 11: "11th", 12: "12th",
};

const TRADITIONAL_PLANETS = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn"];
const REPORT_PLANET_ORDER = [
  "sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn",
  "uranus", "neptune", "pluto", "chiron", "north_node",
];
const MAJOR_ASPECTS = [
  { type: "conjunction", angle: 0, orb: 8 },
  { type: "opposition", angle: 180, orb: 8 },
  { type: "trine", angle: 120, orb: 7 },
  { type: "square", angle: 90, orb: 7 },
  { type: "sextile", angle: 60, orb: 5 },
];
const ANGLE_PRIORITY = ["AC", "MC", "DC", "IC"]; // AC/MC first (identity/vocation), DC/IC second

const MAX_BIRTHPLACE_LINES = 7;
const MAX_GLOBAL_LINES = 5;
const BIRTHPLACE_ORB_KM = 500;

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

function findPosition(data: EphemerisData, name: string): EphemerisPosition | undefined {
  return data.positions.find((p) => p.name.toLowerCase() === name.toLowerCase());
}

function normalizedPlanetName(name: string): string {
  return name.toLowerCase().replace(/\s+/g, "_");
}

/** Builds a TipTap bulletList node from an array of strings. */
function buildBulletList(items: string[]): unknown {
  return {
    type: "bulletList",
    content: items.map((text) => ({
      type: "listItem",
      content: [{ type: "paragraph", content: [{ type: "text", text }] }],
    })),
  };
}

/** Calculates whole-sign house number (1-12) given planet longitude and ASC longitude. */
function getWholeSignHouse(longitude: number, ascLongitude: number): number {
  const ascSign = Math.floor(ascLongitude / 30);
  const planetSign = Math.floor(longitude / 30);
  let house = planetSign - ascSign + 1;
  if (house <= 0) house += 12;
  return house;
}

/** Returns a prose description of emphasized houses in the chart. */

function aspectDelta(a: number, b: number): number {
  const raw = Math.abs(a - b) % 360;
  return raw > 180 ? 360 - raw : raw;
}

function getMajorAspects(data: EphemerisData): EphemerisAspect[] {
  if (Array.isArray(data.aspects) && data.aspects.length > 0) {
    return data.aspects
      .filter((aspect) => {
        const type = aspect.type.toLowerCase();
        return MAJOR_ASPECTS.some((major) => major.type === type) && Number.isFinite(aspect.orb);
      })
      .sort((a, b) => a.orb - b.orb)
      .slice(0, 8);
  }

  const positions = data.positions.filter((pos) =>
    REPORT_PLANET_ORDER.includes(normalizedPlanetName(pos.name))
  );
  const aspects: EphemerisAspect[] = [];

  for (let i = 0; i < positions.length; i++) {
    for (let j = i + 1; j < positions.length; j++) {
      const a = positions[i];
      const b = positions[j];
      const delta = aspectDelta(a.longitude, b.longitude);
      const match = MAJOR_ASPECTS
        .map((major) => ({ ...major, actualOrb: Math.abs(delta - major.angle) }))
        .filter((major) => major.actualOrb <= major.orb)
        .sort((x, y) => x.actualOrb - y.actualOrb)[0];

      if (match) {
        aspects.push({
          planet1: normalizedPlanetName(a.name),
          planet2: normalizedPlanetName(b.name),
          type: match.type,
          orb: Number(match.actualOrb.toFixed(2)),
        });
      }
    }
  }

  return aspects.sort((a, b) => a.orb - b.orb).slice(0, 8);
}

function getChartPatternBullets(data: EphemerisData): string[] {
  const signCounts: Record<string, string[]> = {};
  const houseCounts: Record<number, string[]> = {};
  const angularPlanets: string[] = [];

  for (const pos of data.positions) {
    const planet = displayName(pos.name);
    const sign = getSignFromLongitude(pos.longitude);
    const house = getWholeSignHouse(pos.longitude, data.houses.asc);

    signCounts[sign] = [...(signCounts[sign] ?? []), planet];
    houseCounts[house] = [...(houseCounts[house] ?? []), planet];
    if ([1, 4, 7, 10].includes(house)) {
      angularPlanets.push(`${planet} in the ${ORDINALS[house]} house`);
    }
  }

  const bullets: string[] = [];
  for (const [sign, planets] of Object.entries(signCounts)) {
    if (planets.length >= 3) {
      bullets.push(`Stellium in ${SIGN_NAMES[sign] ?? sign}: ${planets.join(", ")} concentrate the chart through one sign's style and priorities.`);
    }
  }
  for (const [houseText, planets] of Object.entries(houseCounts)) {
    const house = Number(houseText);
    if (planets.length >= 3) {
      bullets.push(`House concentration in the ${ORDINALS[house]} house: ${planets.join(", ")} gather around ${HOUSE_THEMES[house] ?? "this area of life"}.`);
    }
  }
  if (angularPlanets.length > 0) {
    bullets.push(`Angular planets: ${angularPlanets.join("; ")}. These placements tend to be louder, more visible, and harder to leave in the background.`);
  }

  if (bullets.length === 0) {
    bullets.push("No single stellium or angular pile-up dominates the chart. The specificity here comes less from one overwhelming signature and more from how the individual placements talk to each other.");
  }

  return bullets;
}

function buildPlacementSummary(data: EphemerisData, allMacros: GeneratorContext["allMacros"]): unknown[] {
  const nodes: unknown[] = [];
  const placements = REPORT_PLANET_ORDER
    .map((planet) => findPosition(data, planet))
    .filter((pos): pos is EphemerisPosition => Boolean(pos));

  for (const pos of placements) {
    const planet = normalizedPlanetName(pos.name);
    const planetName = displayName(pos.name);
    const sign = getSignFromLongitude(pos.longitude);
    const signName = SIGN_NAMES[sign] ?? sign;
    const house = getWholeSignHouse(pos.longitude, data.houses.asc);
    const houseLabel = ORDINALS[house] ?? `${house}th`;

    nodes.push(buildHeading(3, `${planetName} in ${signName}, ${houseLabel} house`));
    nodes.push(...resolveMacroContent(planet, sign, allMacros).content);
    nodes.push(...resolveMacroContent(planet, `house_${house}`, allMacros).content);
    nodes.push(buildParagraph(
      `${planetName} expresses through ${signName}'s style in the ${houseLabel} house of ${HOUSE_THEMES[house] ?? "this area of life"}.${pos.retrograde ? ` Because ${planetName} is retrograde here, this placement may work more internally, revisively, or against the obvious grain.` : ""}`
    ));
  }

  return nodes;
}

function buildAspectSummary(data: EphemerisData, allMacros: GeneratorContext["allMacros"]): unknown[] {
  const aspects = getMajorAspects(data);
  const nodes: unknown[] = [];

  if (aspects.length === 0) {
    nodes.push(buildParagraph("No major aspects were available in the stored chart data. Recalculating the natal chart may add this layer to the generated report."));
    return nodes;
  }

  nodes.push(buildParagraph(
    "The aspects below describe the active conversations inside the chart — where two planetary functions cooperate, pressure each other, or ask to be integrated over time."
  ));

  for (const aspect of aspects) {
    const planet1 = normalizedPlanetName(aspect.planet1 ?? aspect.planetA ?? "planet");
    const planet2 = normalizedPlanetName(aspect.planet2 ?? aspect.planetB ?? "planet");
    const p1 = displayName(planet1);
    const p2 = displayName(planet2);
    const type = aspect.type.toLowerCase();
    const title = `${p1} ${displayName(type)} ${p2}`;

    nodes.push(buildHeading(3, title));
    nodes.push(...resolveMacroContent(`${planet1}_${planet2}`, type, allMacros).content);
    nodes.push(buildParagraph(
      `This is a ${type} between ${p1} and ${p2}, with an orb of ${aspect.orb.toFixed(2)}°. Read it as one of the chart's repeat patterns: ${p1}'s function and ${p2}'s function are not separate stories here; they shape each other.`
    ));
  }

  return nodes;
}

function getHouseEmphasis(data: EphemerisData): string {
  const counts: Record<number, number> = {};
  for (let i = 1; i <= 12; i++) counts[i] = 0;

  for (const pos of data.positions) {
    const house = getWholeSignHouse(pos.longitude, data.houses.asc);
    if (house >= 1 && house <= 12) counts[house]++;
  }

  // Find emphasized houses (2+ planets) and angular houses (1, 4, 7, 10) with any planets
  const emphasized: number[] = [];
  const angular = [1, 4, 7, 10];

  for (let h = 1; h <= 12; h++) {
    if (counts[h] >= 2) {
      emphasized.push(h);
    } else if (angular.includes(h) && counts[h] >= 1) {
      // Angular houses with even 1 planet are worth noting
      emphasized.push(h);
    }
  }

  if (emphasized.length === 0) {
    return "Your planets are distributed across the chart, without a single dominant house focus. This dispersed pattern suggests a life with broad interests and varied areas of engagement rather than a singular emphasis.";
  }

  const ordinals: Record<number, string> = {
    1: "1st", 2: "2nd", 3: "3rd", 4: "4th", 5: "5th", 6: "6th",
    7: "7th", 8: "8th", 9: "9th", 10: "10th", 11: "11th", 12: "12th",
  };

  if (emphasized.length === 1) {
    const h = emphasized[0];
    const theme = HOUSE_THEMES[h] ?? "this area of life";
    return `Your chart places particular emphasis on the ${ordinals[h]} house, with planetary energy concentrated around themes of ${theme}. This focus suggests a life strongly shaped by this domain.`;
  }

  const houseList = emphasized.map(h => {
    const theme = HOUSE_THEMES[h] ?? "this area";
    return `the ${ordinals[h]} (${theme})`;
  });
  const last = houseList.pop();
  const listStr = houseList.length > 0 ? houseList.join(", ") + ", and " + last : last;

  return `Your chart places emphasis on ${listStr}. The planets gathered in these areas suggest a life shaped by these interweaving themes.`;
}

/** Returns true if the continuous ACG line passes within BIRTHPLACE_ORB_KM of the birth location. */
function isLineNearBirthplace(line: AcgLine, birthLat: number, birthLng: number): boolean {
  return pointToLineKm({ lat: birthLat, lng: birthLng }, line.coordinates) <= BIRTHPLACE_ORB_KM;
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

/** Filters and sorts ACG lines for a section. Traditional planets first; sorted by ANGLE_PRIORITY. */
function curateLines(lines: AcgLine[], nearBirthplace: boolean): AcgLine[] {
  const filtered = lines.filter(line => {
    const planet = line.planet.toLowerCase();
    if (nearBirthplace) {
      // Near birthplace: traditional planets only
      return TRADITIONAL_PLANETS.includes(planet);
    }
    // Global: traditional planets first, outer planets also included
    return true;
  });

  // Sort by angle priority first, then traditional vs outer planet
  const sorted = [...filtered].sort((a, b) => {
    const aAngle = ANGLE_PRIORITY.indexOf(a.lineType.toUpperCase());
    const bAngle = ANGLE_PRIORITY.indexOf(b.lineType.toUpperCase());
    const aPriority = aAngle === -1 ? ANGLE_PRIORITY.length : aAngle;
    const bPriority = bAngle === -1 ? ANGLE_PRIORITY.length : bAngle;

    if (aPriority !== bPriority) return aPriority - bPriority;

    // Within same angle type: traditional planets before outer planets
    const aTraditional = TRADITIONAL_PLANETS.includes(a.planet.toLowerCase());
    const bTraditional = TRADITIONAL_PLANETS.includes(b.planet.toLowerCase());
    if (aTraditional !== bTraditional) return aTraditional ? -1 : 1;

    return 0;
  });

  const max = nearBirthplace ? MAX_BIRTHPLACE_LINES : MAX_GLOBAL_LINES;
  return sorted.slice(0, max);
}

// ─── Main Template Function ───────────────────────────────────────────────────

/**
 * Builds a complete natal report as a TipTap node array.
 * Covers NATL-01 through NATL-06.
 *
 * @param context - Populated GeneratorContext from generateReport()
 * @returns Promise<unknown[]> — array of TipTap nodes
 */
export async function natalTemplate(context: GeneratorContext): Promise<unknown[]> {
  const { personName, personId, chartDataAt, chartData, acgLines, allMacros, birthLat, birthLng } = context;
  const data = chartData as EphemerisData;
  const nodes: unknown[] = [];

  // Derive core signs
  const ascSign = getSignFromLongitude(data.houses.asc);
  const ascRuler = getAscendantRuler(ascSign);
  const sunPos = data.positions.find(p => p.name.toLowerCase() === "sun");
  const moonPos = data.positions.find(p => p.name.toLowerCase() === "moon");
  const sunSign = sunPos ? getSignFromLongitude(sunPos.longitude) : "aries";
  const moonSign = moonPos ? getSignFromLongitude(moonPos.longitude) : "aries";
  const sunHouse = sunPos ? getWholeSignHouse(sunPos.longitude, data.houses.asc) : 1;
  const moonHouse = moonPos ? getWholeSignHouse(moonPos.longitude, data.houses.asc) : 1;
  const rulerDisplayName = ascRuler.charAt(0).toUpperCase() + ascRuler.slice(1);
  const rulerPos = data.positions.find(p => p.name.toLowerCase() === ascRuler);
  const rulerSign = rulerPos ? getSignFromLongitude(rulerPos.longitude) : ascSign;
  const rulerHouse = rulerPos ? getWholeSignHouse(rulerPos.longitude, data.houses.asc) : 1;

  // ── TITLE + CHART ──
  nodes.push(buildHeading(1, `Natal Report: ${personName}`));
  nodes.push(buildChartBlockNode({ personId, chartDataAt, chartLabel: personName }));

  // ── ABOUT THIS REPORT ──
  // Frame the container before the data begins (parallels Solar Return §3).
  nodes.push(buildHeading(2, "About This Report"));
  nodes.push(buildParagraph(
    `This natal report is a portrait — not a forecast. It describes the shape of who you are built to be: where your energies concentrate, what your chart asks of you, and what it makes possible. Read alongside it, not from it.`
  ));
  nodes.push(buildParagraph(
    `A chart is not a fate. It is a vocabulary for the patterns that show up across your life. What you do with what is here is what builds the life this chart can hold.`
  ));

  // ── BIRTH CHART TABLE ──
  nodes.push(buildHeading(2, "Birth Chart"));
  nodes.push(buildPlanetTable(chartData));

  // ── NATL-01: AT A GLANCE ──
  // Thesis sentence + load-bearing-triad bullet list. Same data, synoptic shape.
  nodes.push(buildHeading(2, `${personName} at a Glance`));
  nodes.push(buildParagraph(
    `${SIGN_NAMES[ascSign] ?? ascSign} rising, ${SIGN_NAMES[sunSign] ?? sunSign} Sun, ${SIGN_NAMES[moonSign] ?? moonSign} Moon. This is the load-bearing triad — how you arrive in a room, what you are at the center of yourself, and what you need in order to rest. Everything else in the chart is shaped through this frame.`
  ));
  nodes.push(buildBulletList([
    `${SIGN_NAMES[ascSign] ?? ascSign} rising: the way you orient and the qualities others meet first.`,
    `Sun in ${SIGN_NAMES[sunSign] ?? sunSign} (${ORDINALS[sunHouse] ?? sunHouse + "th"} house): the creative core, the part of you that is becoming.`,
    `Moon in ${SIGN_NAMES[moonSign] ?? moonSign} (${ORDINALS[moonHouse] ?? moonHouse + "th"} house): what you need to feel held, the texture of your inner life.`,
  ]));

  // ── NATL-02: CORE ORIENTATION ──
  nodes.push(buildHeading(2, "Your Core Orientation"));

  // Ascendant / Rising
  nodes.push(buildHeading(3, `Rising: ${SIGN_NAMES[ascSign] ?? ascSign}`));
  const ascResolved = resolveMacroContent(ascSign, "rising", allMacros);
  nodes.push(...ascResolved.content);

  // Ascendant Ruler as Chart Ruler (synthesis anchor)
  nodes.push(buildHeading(3, `${rulerDisplayName} as Chart Ruler`));
  const rulerResolved = resolveMacroContent(ascRuler, "chart_ruler", allMacros);
  nodes.push(...rulerResolved.content);
  nodes.push(buildParagraph(
    `This is the placement to read carefully. ${rulerDisplayName} in ${SIGN_NAMES[rulerSign] ?? rulerSign}, in the ${ORDINALS[rulerHouse] ?? rulerHouse + "th"} house, names what your whole chart is in service of — the work, the orientation, the questions you'll be answering across a life. Do not look past it.`
  ));

  // Sun
  nodes.push(buildHeading(3, `Sun in ${SIGN_NAMES[sunSign] ?? sunSign}`));
  const sunResolved = resolveMacroContent("sun", sunSign, allMacros);
  nodes.push(...sunResolved.content);

  // Moon
  nodes.push(buildHeading(3, `Moon in ${SIGN_NAMES[moonSign] ?? moonSign}`));
  const moonResolved = resolveMacroContent("moon", moonSign, allMacros);
  nodes.push(...moonResolved.content);

  // ── NATL-03: CHART-SPECIFIC PLACEMENTS ──
  nodes.push(buildHeading(2, "Planetary Placements in Detail"));
  nodes.push(buildParagraph(
    "This section moves beyond the load-bearing triad into the specific planet-sign-house combinations that make the chart less generic. Each placement should be read as both a planetary function and an area of life where that function gets practiced."
  ));
  nodes.push(...buildPlacementSummary(data, allMacros));

  // ── NATL-04: ASPECTS + PATTERNS ──
  nodes.push(buildHeading(2, "Major Aspects and Chart Patterns"));
  nodes.push(buildHeading(3, "Chart Patterns"));
  nodes.push(buildBulletList(getChartPatternBullets(data)));
  nodes.push(buildHeading(3, "Major Aspects"));
  nodes.push(...buildAspectSummary(data, allMacros));

  // ── NATL-05: SUPPORTING CONTEXT ──
  nodes.push(buildHeading(2, "Supporting Context"));
  nodes.push(buildHeading(3, "House Emphasis"));
  nodes.push(buildParagraph(getHouseEmphasis(data)));
  nodes.push(buildDignitiesTable(chartData));

  // ── NATL-04: ACG NEAR BIRTHPLACE ──
  const hasBirthCoords = birthLat != null && birthLng != null;
  const birthplaceName = hasBirthCoords ? "Your Birthplace" : "Birthplace";

  nodes.push(buildHeading(2, `Astrocartography Near ${birthplaceName}`));
  nodes.push(buildParagraph(
    "The map below shows your planetary lines — places in the world where specific planets were rising, setting, culminating, or crossing the nadir at the moment of your birth. Lines near your birthplace represent energies that are woven into the fabric of where you began."
  ));

  // MapBlock centered on birthplace
  nodes.push(buildMapBlockNode({
    personId,
    variant: "world",
    chartLabel: personName,
    center: hasBirthCoords ? [birthLng!, birthLat!] : undefined,
    zoom: 1.5,
    acgLines,
  }));

  // Filter lines near birthplace and fetch cities in parallel
  const nearbyLines = hasBirthCoords
    ? curateLines(
        acgLines.filter(line => isLineNearBirthplace(line, birthLat!, birthLng!)),
        true
      )
    : [];

  if (nearbyLines.length > 0) {
    nodes.push(buildHeading(3, "Planets on Angles"));

    const cityResults = await Promise.all(
      nearbyLines.map(line => fetchCitiesNearLine(line.coordinates, "acg-line", 220))
    );

    for (let i = 0; i < nearbyLines.length; i++) {
      const line = nearbyLines[i];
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
      "No major planetary lines pass directly through your birthplace region. The strongest planetary activations in this chart land elsewhere on the globe — birthplace operates as a baseline here, not an amplifier."
    ));
  }

  // ── Parans Section ──
  if (context.paranHits && context.paranHits.length > 0) {
    nodes.push(buildHeading(3, "Paran Contacts"));
    nodes.push(buildParagraph(
      "Parans reveal moments when two planets simultaneously contact the angles of the chart at specific latitudes. The following contacts were found for this chart."
    ));
    nodes.push(buildParanTable(context.paranHits));

    // Narrative paragraphs for top hits (limit to 10 to keep report manageable)
    const topHits = context.paranHits.slice(0, 10);
    for (const hit of topHits) {
      nodes.push(buildParagraph(generateParanNarrative(hit)));
    }
  } else {
    nodes.push(buildHeading(3, "Paran Contacts"));
    nodes.push(buildParagraph(
      "No paran contacts have been calculated for this chart."
    ));
  }

  // ── NATL-05: GLOBAL HIGHLIGHTS ──
  nodes.push(buildHeading(2, "Global Highlights"));
  nodes.push(buildParagraph(
    "Beyond your birthplace, certain planetary lines cross through cities and regions that may hold significance in your life — places of travel, relocation, or deep resonance. The lines below represent some of the most notable activations across the globe."
  ));

  // Global lines = lines NOT near birthplace (or all lines if no birth coords)
  const globalLines = hasBirthCoords
    ? curateLines(
        acgLines.filter(line => !isLineNearBirthplace(line, birthLat!, birthLng!)),
        false
      )
    : curateLines(acgLines, false);

  if (globalLines.length > 0) {
    const globalCityResults = await Promise.all(
      globalLines.map(line => fetchCitiesNearLine(line.coordinates, "acg-line", 220))
    );

    for (let i = 0; i < globalLines.length; i++) {
      const line = globalLines[i];
      const clusters = globalCityResults[i];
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
      "All of your major planetary lines pass near your birthplace region. Your astrocartography is concentrated rather than dispersed — the energies are gathered close to home."
    ));
  }

  // ── NATL-06: LIVING THIS CHART ──
  nodes.push(buildHeading(2, "Living This Chart"));
  nodes.push(buildParagraph(
    `A chart describes the architecture — not the days you'll live inside it. The work of having this chart is showing up to what it asks: ${SIGN_NAMES[ascSign] ?? ascSign}'s way of arriving, ${rulerDisplayName}'s particular pressures, and the dialogue between Sun in ${SIGN_NAMES[sunSign] ?? sunSign} and Moon in ${SIGN_NAMES[moonSign] ?? moonSign} that runs underneath everything else.`
  ));
  nodes.push(buildParagraph(
    `Agency is real here. The placements describe what is available, what is demanded, and what is harder than it should be. What you do with those — the choices made and remade across years — is what actually builds the life this chart can hold.`
  ));
  nodes.push(buildParagraph("Carry forward, especially:"));
  nodes.push(buildBulletList([
    `Where ${rulerDisplayName} sits — the placement that names what your chart is in service of.`,
    `Which house is most populated — the area of life where the most is asked and the most becomes possible.`,
    `What needs ${SIGN_NAMES[moonSign] ?? moonSign} Moon makes on you — these are non-negotiable for sustainability.`,
  ]));

  return nodes;
}
