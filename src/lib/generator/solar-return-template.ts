// ─── Solar Return Report Template ─────────────────────────────────────────────
//
// Builds a complete Solar Return report as a TipTap node array.
// Covers GEN-01 through GEN-05.
// Called by generateReport() in index.ts when reportType === "SOLAR_RETURN".

import type { GeneratorContext } from "./types";
import { resolveMacroContent } from "./resolver";
import {
  buildHeading,
  buildParagraph,
  buildChartBlockNode,
  buildBiwheelBlockNode,
  buildPlanetTable,
  getAscendantRuler,
  getWholeSignHouse,
} from "./assembler";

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

const HOUSE_THEMES: Record<number, string> = {
  1: "identity and the body",
  2: "resources and values",
  3: "communication and local connections",
  4: "home and ancestry",
  5: "creativity and pleasure",
  6: "work and health",
  7: "partnership and others",
  8: "shared resources and transformation",
  9: "meaning and worldview",
  10: "vocation and public life",
  11: "community and aspirations",
  12: "solitude and the unconscious",
};

// ─── Types ────────────────────────────────────────────────────────────────────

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

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getSignFromLongitude(lon: number): string {
  return ZODIAC_ORDER[Math.floor(lon / 30)] ?? "aries";
}

function getSignName(lon: number): string {
  return SIGN_NAMES[getSignFromLongitude(lon)] ?? "Unknown";
}

function findPosition(positions: EphemerisPosition[], name: string): EphemerisPosition | undefined {
  return positions.find((p) => p.name.toLowerCase() === name.toLowerCase());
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

// ─── Main Template Function ───────────────────────────────────────────────────

/**
 * Builds a complete Solar Return report as a TipTap node array.
 * Covers GEN-01 through GEN-05.
 *
 * @param context - Populated GeneratorContext (reportType === "SOLAR_RETURN")
 * @returns Promise<unknown[]> — array of TipTap nodes
 */
export async function solarReturnTemplate(context: GeneratorContext): Promise<unknown[]> {
  const {
    personName,
    personId,
    chartData,
    allMacros,
    srReturnDateUTC,
    srReturnLat,
    srReturnLng,
    srReturnLocationLabel,
    srReturnYear,
    natalChartData,
  } = context;

  const data = chartData as EphemerisData;
  const srAsc = data.houses.asc;
  const srMc = data.houses.mc;
  const srPositions = data.positions;

  const nodes: unknown[] = [];

  // ── SECTION 1 — Header (H1) ───────────────────────────────────────────────
  nodes.push(buildHeading(1, `${personName} Solar Return ${srReturnYear}`));
  nodes.push(buildParagraph(
    `Return date: ${srReturnDateUTC
      ? new Date(srReturnDateUTC).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })
      : "Unknown"}`
  ));
  nodes.push(buildParagraph(
    `Return location: ${srReturnLat?.toFixed(2) ?? "?"}, ${srReturnLng?.toFixed(2) ?? "?"}`
  ));
  nodes.push(buildParagraph("House system: Whole Sign Houses"));

  // ── SECTION 2 — Chart Block (GEN-04) ──────────────────────────────────────
  // CRITICAL: Use srReturnDateUTC / srReturnLat / srReturnLng — NOT natal birth data
  nodes.push(buildChartBlockNode({
    personId,
    chartBirthUTC: srReturnDateUTC ?? null,
    chartLat: srReturnLat ?? null,
    chartLng: srReturnLng ?? null,
    chartLabel: `${personName} Solar Return ${srReturnYear}`,
    caption: "",
  }));

  // ── SECTION 2b — Natal × Solar Return Biwheel ─────────────────────────────
  const srLocationName = srReturnLocationLabel
    ?? (srReturnLat != null && srReturnLng != null
      ? `${srReturnLat.toFixed(2)}, ${srReturnLng.toFixed(2)}`
      : "Solar Return location");
  const srLabel = `${personName} Solar Return ${srReturnYear ?? ""}`.trim();
  let srBiwheelSvg: string | null = null;
  if (srReturnDateUTC && srReturnLat != null && srReturnLng != null) {
    try {
      const svgRes = await fetch("/api/charts/svg-biwheel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          personId,
          transit: { momentUTC: srReturnDateUTC, lat: srReturnLat, lng: srReturnLng },
        }),
      });
      srBiwheelSvg = svgRes?.ok ? await svgRes.text() : null;
    } catch {
      srBiwheelSvg = null;
    }
  }
  nodes.push(buildBiwheelBlockNode({
    personId,
    personName,
    label: `${srLabel} Biwheel`,
    momentUTC: srReturnDateUTC ?? null,
    timezone: null,
    location: srReturnLat != null && srReturnLng != null
      ? { lat: srReturnLat, lng: srReturnLng, name: srLocationName }
      : null,
    svg: srBiwheelSvg,
  }));

  // ── SECTION 2c — Planetary Placements Table ───────────────────────────────
  nodes.push(buildHeading(3, "Planetary Placements"));
  nodes.push(buildPlanetTable(data));

  // ── SECTION 3 — Framing (H2) ──────────────────────────────────────────────
  nodes.push(buildHeading(2, "About This Report"));
  const coverageStart = srReturnDateUTC
    ? new Date(srReturnDateUTC).getFullYear()
    : srReturnYear ?? "this year";
  nodes.push(buildParagraph(
    `This Solar Return chart covers the year from your ${srReturnYear} birthday to your ${(srReturnYear ?? 0) + 1} birthday. It is cast for the exact moment the Sun returns to its natal position and should be read alongside your natal chart — not as a replacement for it. The placements here describe the themes, textures, and pressures of this particular year.`
  ));
  nodes.push(buildParagraph(
    `A Solar Return is not a fate map. It describes the territory you are moving through and the energies available to you. How you work with what is here determines the shape of the year.`
  ));

  // ── SECTION 4 — Year at a Glance (H2) ─────────────────────────────────────
  nodes.push(buildHeading(2, "Year at a Glance"));

  const srAscSign = getSignFromLongitude(srAsc);
  const srAscName = SIGN_NAMES[srAscSign] ?? srAscSign;
  const srSunPos = findPosition(srPositions, "sun");
  const srMoonPos = findPosition(srPositions, "moon");
  const srSunHouse = srSunPos ? getWholeSignHouse(srSunPos.longitude, srAsc) : 1;
  const srMoonHouse = srMoonPos ? getWholeSignHouse(srMoonPos.longitude, srAsc) : 4;
  const srSunSign = srSunPos ? getSignName(srSunPos.longitude) : "Unknown";
  const srMoonSign = srMoonPos ? getSignName(srMoonPos.longitude) : "Unknown";

  // Detect stellium: 3+ planets in one sign
  const signCounts: Record<string, number> = {};
  for (const pos of srPositions) {
    const sign = getSignFromLongitude(pos.longitude);
    signCounts[sign] = (signCounts[sign] ?? 0) + 1;
  }
  const stelliumSign = Object.entries(signCounts).find(([, count]) => count >= 3)?.[0];
  const stelliumNote = stelliumSign
    ? `A concentration of planets in ${SIGN_NAMES[stelliumSign] ?? stelliumSign} gives this year a focused, intensified quality around the themes of that sign.`
    : "";

  const coreThemes = [
    `${srAscName} rising brings a ${srAscSign === "scorpio" ? "penetrating" : srAscSign === "aries" ? "pioneering" : srAscSign === "capricorn" ? "disciplined" : srAscSign === "cancer" ? "nurturing" : "distinctive"} quality to the year's opening frame`,
    `Sun in the ${ORDINALS[srSunHouse] ?? String(srSunHouse)} house: ${HOUSE_THEMES[srSunHouse] ?? "this area of life"} takes center stage`,
    `Moon in ${srMoonSign} (${ORDINALS[srMoonHouse] ?? String(srMoonHouse)} house): emotional tone shaped by ${HOUSE_THEMES[srMoonHouse] ?? "this domain"}`,
  ];

  if (stelliumNote) coreThemes.push(stelliumNote);

  const growthEdges = [
    `Leaning into the demands of the ${srAscName} Ascendant without losing what grounds you`,
    `Integrating the Sun's ${HOUSE_THEMES[srSunHouse] ?? "focus"} without narrowing your field of view`,
  ];
  const supports = [
    `The Moon's placement in ${srMoonSign} offers emotional anchoring when the year's intensity peaks`,
    `Resources available through the ${ORDINALS[srMoonHouse] ?? String(srMoonHouse)} house as a place of renewal`,
  ];

  nodes.push(buildParagraph("Core themes this year:"));
  nodes.push(buildBulletList(coreThemes));
  nodes.push(buildParagraph("Growth edges:"));
  nodes.push(buildBulletList(growthEdges));
  nodes.push(buildParagraph("Supports and resources:"));
  nodes.push(buildBulletList(supports));
  nodes.push(buildParagraph(
    `The pacing of this year is shaped by ${srAscName} rising — expect ${srAscSign === "scorpio" || srAscSign === "capricorn" ? "periods of deep sustained effort alternating with necessary rest" : srAscSign === "gemini" || srAscSign === "sagittarius" ? "movement and variety, with bursts of activity followed by scattering" : "a relatively even rhythm with specific inflection points demanding attention"}.`
  ));

  // ── SECTION 5 — Shape of the Year (H2) ────────────────────────────────────
  nodes.push(buildHeading(2, "The Shape of the Year"));

  const srAscRuler = getAscendantRuler(srAscSign);
  const srAscRulerDisplayName = srAscRuler.charAt(0).toUpperCase() + srAscRuler.slice(1);
  const srAscRulerPos = findPosition(srPositions, srAscRuler);
  const srAscRulerSign = srAscRulerPos ? getSignName(srAscRulerPos.longitude) : "Unknown";
  const srAscRulerHouse = srAscRulerPos ? getWholeSignHouse(srAscRulerPos.longitude, srAsc) : 1;

  nodes.push(buildParagraph(
    `With ${srAscName} rising, the central storyline of this year is filtered through ${srAscSign}'s core qualities. The Ascendant ruler is ${srAscRulerDisplayName}, placed in ${srAscRulerSign} in the ${ORDINALS[srAscRulerHouse] ?? String(srAscRulerHouse)} house — this placement is the keystone of the year's arc. ${HOUSE_THEMES[srAscRulerHouse] ? `The themes of ${HOUSE_THEMES[srAscRulerHouse]} are therefore woven into everything that unfolds.` : ""}`
  ));

  // Angular planets (within 8 degrees of asc/mc/dsc/ic angles)
  const angularPlanets = srPositions.filter((pos) => {
    const dsc = (srAsc + 180) % 360;
    const ic = (srMc + 180) % 360;
    const angles = [srAsc, srMc, dsc, ic];
    return angles.some((angle) => {
      const diff = Math.abs(pos.longitude - angle) % 360;
      return Math.min(diff, 360 - diff) <= 8;
    });
  });

  if (angularPlanets.length > 0) {
    nodes.push(buildParagraph(
      `Angular planets amplify the year's themes significantly: ${angularPlanets.map(p => p.name).join(", ")} ${angularPlanets.length === 1 ? "is" : "are"} placed on or near the angles. Angular energy does not stay private — it expresses in ways others can see.`
    ));
  }

  // Sun's role
  nodes.push(buildParagraph(
    `The Solar Return Sun in ${srSunSign} occupies the ${ORDINALS[srSunHouse] ?? String(srSunHouse)} house, putting the themes of ${HOUSE_THEMES[srSunHouse] ?? "this area"} at the heart of the year's creative and vital energy. This is where you are being asked to grow, show up, and invest meaningfully.`
  ));

  // Sun macro by house (GEN-03: house key format)
  const sunResolved = resolveMacroContent("sun", `house_${srSunHouse}`, allMacros);
  nodes.push(...sunResolved.content);

  // ASC ruler macro by sign
  const ascRulerResolved = resolveMacroContent(srAscRuler, srAscSign, allMacros);
  nodes.push(...ascRulerResolved.content);

  // ── SECTION 6 — Emotional Landscape (H2) ──────────────────────────────────
  nodes.push(buildHeading(2, "Emotional Landscape and Personal Life"));

  const venusPos = findPosition(srPositions, "venus");
  const venusSign = venusPos ? getSignFromLongitude(venusPos.longitude) : null;
  const venusHouse = venusPos ? getWholeSignHouse(venusPos.longitude, srAsc) : null;
  const venusSignName = venusSign ? (SIGN_NAMES[venusSign] ?? venusSign) : "Unknown";

  nodes.push(buildParagraph(
    `The Moon in ${srMoonSign} in the ${ORDINALS[srMoonHouse] ?? String(srMoonHouse)} house describes your emotional landscape this year — what you need to feel safe, where belonging is found, and what domestic or relational themes will surface. ${srMoonSign === "scorpio" || srMoonSign === "pisces" || srMoonSign === "cancer" ? "The depth and sensitivity of this Moon placement suggest a year of significant emotional processing." : srMoonSign === "gemini" || srMoonSign === "aquarius" || srMoonSign === "libra" ? "The air-sign quality here suggests an emotional need for connection, conversation, and relational exchange." : "This Moon placement brings a grounded, pragmatic quality to how you navigate emotional terrain."}`
  ));

  // Moon macro by sign
  const moonResolved = resolveMacroContent("moon", getSignFromLongitude(srMoonPos?.longitude ?? 0), allMacros);
  nodes.push(...moonResolved.content);

  if (venusPos && venusSign && venusHouse !== null) {
    nodes.push(buildParagraph(
      `Venus in ${venusSignName} in the ${ORDINALS[venusHouse] ?? String(venusHouse)} house shapes the relational texture and aesthetic sensibility of the year. ${HOUSE_THEMES[venusHouse] ? `The themes of ${HOUSE_THEMES[venusHouse]} are colored by Venus's desire for beauty, connection, and value.` : ""}`
    ));

    const venusResolved = resolveMacroContent("venus", venusSign, allMacros);
    nodes.push(...venusResolved.content);
  }

  // ── SECTION 7 — Work, Vocation (H2) ───────────────────────────────────────
  nodes.push(buildHeading(2, "Work, Vocation, and Outward Direction"));

  const srMcSign = getSignFromLongitude(srMc);
  const mcRuler = getAscendantRuler(srMcSign);
  const mcRulerDisplayName = mcRuler.charAt(0).toUpperCase() + mcRuler.slice(1);
  const mcRulerPos = findPosition(srPositions, mcRuler);
  const mcRulerHouse = mcRulerPos ? getWholeSignHouse(mcRulerPos.longitude, srAsc) : null;

  nodes.push(buildParagraph(
    `The MC at ${SIGN_NAMES[srMcSign] ?? srMcSign} shapes what direction your outward ambition and professional life are pointed this year. The MC ruler is ${mcRulerDisplayName}${mcRulerHouse !== null ? `, operating from the ${ORDINALS[mcRulerHouse] ?? String(mcRulerHouse)} house — ${HOUSE_THEMES[mcRulerHouse ?? 10] ?? "this domain"} informs how your vocational energy expresses` : ""}.`
  ));

  // Planets in 10th, 6th houses
  const tenthHousePlanets = srPositions.filter(
    (pos) => getWholeSignHouse(pos.longitude, srAsc) === 10
  );
  const sixthHousePlanets = srPositions.filter(
    (pos) => getWholeSignHouse(pos.longitude, srAsc) === 6
  );

  if (tenthHousePlanets.length > 0) {
    nodes.push(buildParagraph(
      `Planets in the 10th house — ${tenthHousePlanets.map(p => p.name).join(", ")} — bring direct focus to public life, career, and reputation this year. These are visible placements; what you build here can be seen.`
    ));
  }

  if (sixthHousePlanets.length > 0) {
    nodes.push(buildParagraph(
      `The 6th house holds ${sixthHousePlanets.map(p => p.name).join(", ")} this year, activating themes of daily work, craft, service, and health. Sustainable routines matter especially when planets are gathered here.`
    ));
  }

  // MC ruler macro by house
  if (mcRulerHouse !== null) {
    const mcRulerResolved = resolveMacroContent(mcRuler, `house_${mcRulerHouse}`, allMacros);
    nodes.push(...mcRulerResolved.content);
  }

  // ── SECTION 8 — Tensions (H2) ─────────────────────────────────────────────
  nodes.push(buildHeading(2, "Tensions, Thresholds, and Necessary Change"));

  const marsPos = findPosition(srPositions, "mars");
  const saturnPos = findPosition(srPositions, "saturn");
  const marsSign = marsPos ? getSignFromLongitude(marsPos.longitude) : null;
  const saturnSign = saturnPos ? getSignFromLongitude(saturnPos.longitude) : null;
  const marsHouse = marsPos ? getWholeSignHouse(marsPos.longitude, srAsc) : null;
  const saturnHouse = saturnPos ? getWholeSignHouse(saturnPos.longitude, srAsc) : null;
  const marsSignName = marsSign ? (SIGN_NAMES[marsSign] ?? marsSign) : "Unknown";
  const saturnSignName = saturnSign ? (SIGN_NAMES[saturnSign] ?? saturnSign) : "Unknown";

  if (marsPos && marsSign !== null && marsHouse !== null) {
    nodes.push(buildParagraph(
      `Mars in ${marsSignName} in the ${ORDINALS[marsHouse] ?? String(marsHouse)} house marks where drive, assertion, and friction show up this year. ${HOUSE_THEMES[marsHouse] ? `The themes of ${HOUSE_THEMES[marsHouse]} are where Mars's energy — and its demands — are most concentrated.` : ""} Do not soften this; name what it is asking you to do and act accordingly.`
    ));

    const marsResolved = resolveMacroContent("mars", marsSign, allMacros);
    nodes.push(...marsResolved.content);
  }

  if (saturnPos && saturnSign !== null && saturnHouse !== null) {
    nodes.push(buildParagraph(
      `Saturn in ${saturnSignName} in the ${ORDINALS[saturnHouse] ?? String(saturnHouse)} house is where the year's structural demands and long-term commitments accumulate. ${HOUSE_THEMES[saturnHouse] ? `In the domain of ${HOUSE_THEMES[saturnHouse]}, Saturn asks for patience, integrity, and a willingness to earn what you seek.` : ""}`
    ));

    const saturnResolved = resolveMacroContent("saturn", saturnSign, allMacros);
    nodes.push(...saturnResolved.content);
  }

  // Outer planets by house
  const uranusPos = findPosition(srPositions, "uranus");
  const plutoPos = findPosition(srPositions, "pluto");

  if (uranusPos) {
    const uranusHouse = getWholeSignHouse(uranusPos.longitude, srAsc);
    nodes.push(buildParagraph(
      `Uranus in the ${ORDINALS[uranusHouse] ?? String(uranusHouse)} house can introduce unexpected disruptions or liberating breaks from convention in the domain of ${HOUSE_THEMES[uranusHouse] ?? "this area of life"}.`
    ));
  }

  if (plutoPos) {
    const plutoHouse = getWholeSignHouse(plutoPos.longitude, srAsc);
    nodes.push(buildParagraph(
      `Pluto in the ${ORDINALS[plutoHouse] ?? String(plutoHouse)} house deepens and intensifies the transformational pressure around ${HOUSE_THEMES[plutoHouse] ?? "this domain"}. What cannot be sustained will be composted.`
    ));
  }

  // ── SECTION 9 — Meaning, Spirit (H2) ──────────────────────────────────────
  nodes.push(buildHeading(2, "Meaning, Spirituality, and Inner Development"));

  const neptunePos = findPosition(srPositions, "neptune");
  const neptuneHouse = neptunePos ? getWholeSignHouse(neptunePos.longitude, srAsc) : null;

  if (neptunePos && neptuneHouse !== null) {
    const neptuneSign = getSignFromLongitude(neptunePos.longitude);
    const neptuneSignName = SIGN_NAMES[neptuneSign] ?? neptuneSign;
    nodes.push(buildParagraph(
      `Neptune in ${neptuneSignName} in the ${ORDINALS[neptuneHouse] ?? String(neptuneHouse)} house describes where dissolution, vision, and transcendence are operating this year. In the domain of ${HOUSE_THEMES[neptuneHouse] ?? "this area"}, the boundaries are deliberately thin — surrender is sometimes the appropriate response.`
    ));

    const neptuneResolved = resolveMacroContent("neptune", neptuneSign, allMacros);
    nodes.push(...neptuneResolved.content);
  }

  // 9th house planets
  const ninthHousePlanets = srPositions.filter(
    (pos) => getWholeSignHouse(pos.longitude, srAsc) === 9
  );
  const twelfthHousePlanets = srPositions.filter(
    (pos) => getWholeSignHouse(pos.longitude, srAsc) === 12
  );

  if (ninthHousePlanets.length > 0) {
    nodes.push(buildParagraph(
      `The 9th house is activated this year by ${ninthHousePlanets.map(p => p.name).join(", ")}, expanding the domain of meaning, worldview, travel, and philosophical inquiry. An invitation to learn something that changes you.`
    ));
  }

  if (twelfthHousePlanets.length > 0) {
    nodes.push(buildParagraph(
      `${twelfthHousePlanets.map(p => p.name).join(", ")} ${twelfthHousePlanets.length === 1 ? "moves" : "move"} through the 12th house this year, calling attention to the unconscious, solitude, spiritual practice, and what lies beneath the surface of visible life.`
    ));
  }

  // ── SECTION 10 — This Year for This Person (H2) — GEN-02 natal overlay ───
  nodes.push(buildHeading(2, "This Year for This Person"));

  // GEN-02: natalAsc as reference — intentional, not srAsc
  const natalData = context.natalChartData as { positions?: EphemerisPosition[]; houses?: { asc: number; mc: number } } | null;

  if (!natalData?.houses?.asc) {
    nodes.push(buildParagraph(
      "Natal comparison data not available — recalculate the natal chart and regenerate this report."
    ));
  } else {
    const natalAsc = natalData.houses.asc; // GEN-02: natalAsc as reference — intentional, not srAsc

    // SR ASC in natal houses
    const srAscInNatalHouse = getWholeSignHouse(srAsc, natalAsc);
    // SR Sun in natal houses
    const srSunInNatalHouse = srSunPos ? getWholeSignHouse(srSunPos.longitude, natalAsc) : null;
    // SR Moon in natal houses
    const srMoonInNatalHouse = srMoonPos ? getWholeSignHouse(srMoonPos.longitude, natalAsc) : null;

    nodes.push(buildParagraph(
      `This Solar Return is personal in a specific way: the Solar Return Ascendant falls in your natal ${ORDINALS[srAscInNatalHouse] ?? String(srAscInNatalHouse)} house (${HOUSE_THEMES[srAscInNatalHouse] ?? "this area"}). This tells you which part of your natal chart is being activated as the year's primary frame — not just in theory, but in lived experience.`
    ));

    if (srSunInNatalHouse !== null) {
      nodes.push(buildParagraph(
        `The Solar Return Sun in your natal ${ORDINALS[srSunInNatalHouse] ?? String(srSunInNatalHouse)} house (${HOUSE_THEMES[srSunInNatalHouse] ?? "this area"}) concentrates this year's vital creative energy in a domain that carries its own natal weight and history for you.`
      ));
    }

    if (srMoonInNatalHouse !== null) {
      nodes.push(buildParagraph(
        `The Solar Return Moon in your natal ${ORDINALS[srMoonInNatalHouse] ?? String(srMoonInNatalHouse)} house (${HOUSE_THEMES[srMoonInNatalHouse] ?? "this area"}) shapes the emotional resonance between this year and your natal foundations. What you have always felt in this domain may surface with unusual clarity.`
      ));
    }
  }

  // ── SECTION 11 — Practical Guidance (H2) ──────────────────────────────────
  nodes.push(buildHeading(2, "Practical Guidance"));

  nodes.push(buildParagraph(
    `The themes above are not a fixed script — they are a map. Working consciously with what this year offers means naming what is hard without catastrophizing, and engaging what is available without overreaching. Below are grounding prompts to help orient the year.`
  ));

  const reflectionPrompts = [
    `Where is the ${srAscName} Ascendant asking me to show up differently than I have before?`,
    `What does the Sun in the ${ORDINALS[srSunHouse] ?? String(srSunHouse)} house ask me to build, invest in, or claim this year?`,
    `What does the Moon in ${srMoonSign} need to feel held — and am I providing that for myself?`,
    marsSign !== null ? `Where is Mars in ${marsSignName} calling me to act decisively rather than waiting for the right moment?` : `Where do I need to direct my energy intentionally rather than letting friction direct me?`,
  ];

  nodes.push(buildBulletList(reflectionPrompts));

  // ── SECTION 12 — Closing Synthesis (H2) ───────────────────────────────────
  nodes.push(buildHeading(2, "Closing Synthesis"));

  nodes.push(buildParagraph(
    `The arc of this year, ${srReturnYear} to ${(srReturnYear ?? 0) + 1}, is shaped above all by ${srAscName} rising and the Sun's placement in the ${ORDINALS[srSunHouse] ?? String(srSunHouse)} house. These two factors together describe both the identity you are trying to inhabit and the domain you are being asked to develop. Everything else — the emotional textures, the vocational demands, the tensions — is layered on top of that foundational story.`
  ));

  nodes.push(buildParagraph(
    `Agency is real here. The placements describe what is available, what is demanded, and what must be composted — but not what will happen. What you do with the year's architecture is yours to determine. The invitation is to enter it consciously: knowing the terrain, naming the challenges honestly, and trusting your capacity to navigate what comes.`
  ));

  return nodes;
}
