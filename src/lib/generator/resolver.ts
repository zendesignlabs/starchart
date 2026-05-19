// ─── Macro Resolver ───────────────────────────────────────────────────────────
// Core domain logic for Phase 10 generator.
// Determines how planet-angle interpretation content is resolved from the macro
// library using a deterministic, priority-ordered 4-tier fallback chain.
//
// Tier 1: Exact triggerKey match (e.g., "sun_ac")
// Tier 2: Composition — planet macro + angle macro concatenated
// Tier 3: Planet-only or angle-only macro
// Tier 4: Deterministic fallback prose

import type { MacroRecord, ResolvedSection } from "./types";

// ─── normalizeTriggerKey ──────────────────────────────────────────────────────

/** Normalize a trigger key to lowercase with underscores.
 *  "sun-ac" → "sun_ac", "Sun AC" → "sun_ac", "sun_ac" → "sun_ac"
 */
export function normalizeTriggerKey(key: string): string {
  return key.toLowerCase().replace(/[\s-]/g, "_");
}

// ─── expandNodes ──────────────────────────────────────────────────────────────

/** Expand any macroBlock wrappers into their prose content nodes.
 *  Mirrors the pattern in src/components/editor/MacroPickerModal.tsx.
 */
export function expandNodes(nodes: unknown[]): unknown[] {
  return nodes.flatMap((node) => {
    const n = node as {
      type: string;
      attrs?: Record<string, unknown>;
      content?: unknown[];
    };
    if (n.type === "macroBlock") {
      const snapshot = n.attrs?.contentSnapshot as {
        content?: unknown[];
      } | null;
      if (snapshot?.content && snapshot.content.length > 0) {
        return expandNodes(snapshot.content);
      }
      return [
        {
          type: "paragraph",
          content: [{ type: "text", text: n.attrs?.title ?? "" }],
        },
      ];
    }
    return [node];
  });
}

// ─── Fallback Prose ───────────────────────────────────────────────────────────

/** Deterministic fallback prose for the most common planet-angle combinations.
 *  Written in a reflective, orienting voice (Chani-adjacent).
 */
const FALLBACK_PROSE: Record<string, string> = {
  // Sun
  sun_ac:
    "With the Sun on the Ascendant line, your sense of self is amplified here. This is a place where you are seen, perhaps more fully than you are accustomed to. The invitation is to step into visibility, trusting that who you are is enough.",
  sun_mc:
    "With the Sun at the Midheaven line, your purpose becomes publicly legible in this place. There is a quality of recognition available here — for the work you do and the person you are becoming. This location asks you to stand in your ambitions without apology.",
  sun_dc:
    "With the Sun on the Descendant line, the quality of your relationships is illuminated here. This place draws out who you are through the mirror of others. Significant partnerships — personal or professional — tend to form more easily here.",
  sun_ic:
    "With the Sun at the Imum Coeli line, the roots of your identity feel more available here. This is a place suited for inner work, for understanding where you come from and what truly grounds you. Home, in its deepest sense, is what this line activates.",

  // Moon
  moon_ac:
    "With the Moon on the Ascendant line, your emotional nature is closer to the surface here. This place heightens your sensitivity and receptivity. You may find yourself more visible in your vulnerability — and more available to genuine connection because of it.",
  moon_mc:
    "With the Moon at the Midheaven line, your emotional life becomes part of your public story in this place. Your instincts about what the world needs may be especially sharp here. Caregiving, nurturing, and emotionally responsive work can flourish in this location.",
  moon_dc:
    "With the Moon on the Descendant line, relationships here carry an emotional depth and intimacy that may feel unfamiliar. You may find yourself drawn to nurturing partnerships, or attracting those who offer care. The relational field here is tender and needs tending.",
  moon_ic:
    "With the Moon at the Imum Coeli line, the body's sense of belonging is heightened here. This place can feel like home in a visceral, cellular way — or it can bring old emotional patterns to the surface for healing. Either way, it roots you.",

  // Mercury
  mercury_ac:
    "With Mercury on the Ascendant line, your voice and mind are amplified here. This place supports thinking, writing, speaking, and connecting ideas. You may notice your communication is sharper and more received in this location.",
  mercury_mc:
    "With Mercury at the Midheaven line, your intelligence and communicative gifts become part of your professional identity here. Teaching, publishing, consulting, and any work that requires precision of thought can reach new heights in this place.",
  mercury_dc:
    "With Mercury on the Descendant line, the relationships formed here tend to be intellectually stimulating. Conversation, shared ideas, and mental compatibility are central to the connections you make. Partnership here is as much a meeting of minds as anything else.",
  mercury_ic:
    "With Mercury at the Imum Coeli line, the inner dialogue becomes louder and more textured in this place. Journaling, reflection, and making sense of your private inner world are especially supported here. Your family stories and inherited patterns may surface for examination.",

  // Venus
  venus_ac:
    "With Venus on the Ascendant line, you carry an ease and magnetism here that others respond to. Beauty, pleasure, and creative expression feel more accessible in this place. You may find yourself more at home in your own skin.",
  venus_mc:
    "With Venus at the Midheaven line, the work you do here carries a quality of beauty and relational grace. Your professional reputation may become associated with aesthetics, harmony, or the arts. This is a place where love and vocation can align.",
  venus_dc:
    "With Venus on the Descendant line, the terrain of love and partnership is particularly rich here. Significant relationships — those that soften and open you — are more likely to form in this location. This place invites you into deeper relating.",
  venus_ic:
    "With Venus at the Imum Coeli line, pleasure and beauty are woven into the private fabric of life here. This place supports creating a home environment that truly nourishes you. The inner sense of worthiness and ease with receiving may deepen here.",

  // Mars
  mars_ac:
    "With Mars on the Ascendant line, your drive, vitality, and directness are amplified here. This place calls you into action and may sharpen your sense of what you want. The challenge is to channel that energy without burning yourself out.",
  mars_mc:
    "With Mars at the Midheaven line, ambition becomes a defining theme of your public life here. This place rewards bold initiative and a willingness to compete or lead. Your professional drive is visible, for better and for worse.",
  mars_dc:
    "With Mars on the Descendant line, the energy in your relationships runs hot here. Passion, conflict, and the negotiation of desire are woven into the relational field. The invitation is to meet others with honesty about what you want.",
  mars_ic:
    "With Mars at the Imum Coeli line, the private self is more activated and restless in this place. Old anger or unresolved drives may surface. This location can be generative if that energy is directed toward inner work or the creation of something personally meaningful.",

  // Jupiter
  jupiter_ac:
    "With Jupiter on the Ascendant line, a quality of expansion and good fortune accompanies your presence here. Others may experience you as generous, wise, or lucky. This is a place that can amplify your possibilities if you are willing to grow.",
  jupiter_mc:
    "With Jupiter at the Midheaven line, your professional life is marked by opportunity and expansion in this location. Recognition, abundance, and a sense of meaningful contribution are available. The work here has a quality of largeness to it.",
  jupiter_dc:
    "With Jupiter on the Descendant line, the relationships here tend to be expansive and growth-oriented. Teachers, mentors, and partners who enlarge your world find you more easily here. Collaboration carries a quality of abundance.",
  jupiter_ic:
    "With Jupiter at the Imum Coeli line, a feeling of inner abundance and philosophical groundedness supports life in this place. The private self expands here. This location can bring a sense of meaning and rootedness that is hard to find elsewhere.",

  // Saturn
  saturn_ac:
    "With Saturn on the Ascendant line, this place calls you into greater seriousness about who you are and how you show up. There is a maturing quality to life here — not necessarily easy, but deeply developmental. The work here is real and lasting.",
  saturn_mc:
    "With Saturn at the Midheaven line, the professional path here demands integrity, patience, and a willingness to earn what you seek. Success does not come easily in this place, but what is built tends to endure. This location rewards sustained effort.",
  saturn_dc:
    "With Saturn on the Descendant line, relationships here ask for commitment, honesty, and the willingness to face difficulty. Partnerships formed in this location can be long-lasting, but they require real work. The relational field here is structured and serious.",
  saturn_ic:
    "With Saturn at the Imum Coeli line, the private self is asked to reckon with old structures, inherited burdens, and the weight of the past. This place can feel heavy, but it also offers an opportunity for foundational healing — the kind that changes the lineage.",
};

const PLANET_ESSENCE: Record<string, string> = {
  uranus: "awakening and disruption",
  neptune: "dissolution and vision",
  pluto: "transformation and depth",
  chiron: "wounding and healing",
  north_node: "destiny and growth",
  default: "planetary energy",
};

const ANGLE_MEANING: Record<string, string> = {
  ac: "the body and self-presentation",
  mc: "the public role and vocation",
  dc: "relationship and the encounter with the other",
  ic: "the roots and inner foundation",
  rising: "the body and self-presentation",
  default: "this angle of the chart",
};

const ANGLE_ABBREVIATIONS = new Set(["ac", "mc", "dc", "ic"]);

function formatAngleDisplay(angle: string): string {
  const lower = angle.toLowerCase();
  if (ANGLE_ABBREVIATIONS.has(lower)) return lower.toUpperCase();
  return lower
    .replace(/_/g, " ")
    .split(" ")
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(" ");
}

function getFallbackProse(planet: string, angle: string): unknown[] {
  const key = `${planet.toLowerCase()}_${angle.toLowerCase()}`;
  const prose = FALLBACK_PROSE[key];

  if (prose) {
    return [{ type: "paragraph", content: [{ type: "text", text: prose }] }];
  }

  // Generic template for outer planets and other combinations
  const normalizedPlanet = planet.toLowerCase();
  const normalizedAngle = angle.toLowerCase();
  const planetName =
    normalizedPlanet.charAt(0).toUpperCase() + normalizedPlanet.slice(1).replace(/_/g, " ");
  const houseNumber = normalizedAngle.match(/^house_(\d{1,2})$/)?.[1];
  if (houseNumber) {
    const text = `${planetName} in the ${houseNumber} house brings this planet's function into that area of life. Read this as a placement-specific prompt: where this house asks for attention, ${planetName} describes the style, pressure, and resource available there.`;
    return [{ type: "paragraph", content: [{ type: "text", text }] }];
  }

  const angleName = formatAngleDisplay(normalizedAngle);
  const planetEssence =
    PLANET_ESSENCE[normalizedPlanet] ?? PLANET_ESSENCE.default;
  const angleMeaning =
    ANGLE_MEANING[normalizedAngle] ?? ANGLE_MEANING.default;

  const text = `With ${planetName} at the ${angleName}, there is a quality of ${planetEssence} expressed through ${angleMeaning}. This place invites you to work consciously with this planetary energy.`;

  return [{ type: "paragraph", content: [{ type: "text", text }] }];
}

// ─── resolveMacroContent ──────────────────────────────────────────────────────

/** Resolve interpretation content for a planet-angle combination using a
 *  deterministic 4-tier fallback chain.
 *
 *  @param planet - e.g. "sun", "moon", "venus"
 *  @param angle  - e.g. "ac", "mc", "dc", "ic"
 *  @param allMacros - the full macro library to search
 *  @returns ResolvedSection with non-empty content array
 */
export function resolveMacroContent(
  planet: string,
  angle: string,
  allMacros: MacroRecord[]
): ResolvedSection {
  const lookupKey = normalizeTriggerKey(`${planet}_${angle}`);

  // Tier 1: Exact triggerKey match
  const exactMatch = allMacros.find(
    (m) => normalizeTriggerKey(m.triggerKey) === lookupKey
  );
  if (exactMatch) {
    return {
      planet,
      angle,
      source: "exact",
      content: expandNodes(exactMatch.contentJson.content ?? []),
    };
  }

  const normalizedPlanet = planet.toLowerCase();
  const normalizedAngle = normalizeTriggerKey(angle);
  const houseNumber = normalizedAngle.match(/^house_(\d{1,2})$/)?.[1];

  // Tier 1b: Exact tag match. This lets sign/house/aspect-style macros be
  // selected even when their triggerKey is human-readable rather than
  // machine-exact (for example: tags planet=sun + house=1).
  const taggedExact = allMacros.find((m) => {
    const tags = m.tags ?? {};
    const planetMatches = tags.planet?.toLowerCase() === normalizedPlanet;
    const angleMatches = tags.angle ? normalizeTriggerKey(tags.angle) === normalizedAngle : false;
    const signMatches = tags.sign ? normalizeTriggerKey(tags.sign) === normalizedAngle : false;
    const houseMatches = houseNumber != null && tags.house === houseNumber;
    return planetMatches && (angleMatches || signMatches || houseMatches);
  });
  if (taggedExact) {
    return {
      planet,
      angle,
      source: "exact",
      content: expandNodes(taggedExact.contentJson.content ?? []),
    };
  }

  // Find planet-only macro: has planet tag matching, no more-specific tag
  const planetMacros = allMacros
    .filter(
      (m) =>
        m.tags?.planet?.toLowerCase() === normalizedPlanet &&
        !m.tags?.angle &&
        !m.tags?.sign &&
        !m.tags?.house
    )
    .sort((a, b) => a.triggerKey.localeCompare(b.triggerKey));
  const planetMacro = planetMacros[0];

  // Find angle/sign/house-only macro: has specific tag matching, no planet tag
  const angleMacros = allMacros
    .filter((m) => {
      const tags = m.tags ?? {};
      if (tags.planet) return false;
      const angleMatches = tags.angle ? normalizeTriggerKey(tags.angle) === normalizedAngle : false;
      const signMatches = tags.sign ? normalizeTriggerKey(tags.sign) === normalizedAngle : false;
      const houseMatches = houseNumber != null && tags.house === houseNumber;
      return angleMatches || signMatches || houseMatches;
    })
    .sort((a, b) => a.triggerKey.localeCompare(b.triggerKey));
  const angleMacro = angleMacros[0];

  // Tier 2: Composition — both planet and angle macros found
  if (planetMacro && angleMacro) {
    return {
      planet,
      angle,
      source: "composed",
      content: [
        ...expandNodes(planetMacro.contentJson.content ?? []),
        ...expandNodes(angleMacro.contentJson.content ?? []),
      ],
    };
  }

  // Tier 3a: Planet-only
  if (planetMacro) {
    return {
      planet,
      angle,
      source: "planet-only",
      content: expandNodes(planetMacro.contentJson.content ?? []),
    };
  }

  // Tier 3b: Angle-only
  if (angleMacro) {
    return {
      planet,
      angle,
      source: "angle-only",
      content: expandNodes(angleMacro.contentJson.content ?? []),
    };
  }

  // Tier 4: Fallback prose
  return {
    planet,
    angle,
    source: "fallback",
    content: getFallbackProse(planet, angle),
  };
}
