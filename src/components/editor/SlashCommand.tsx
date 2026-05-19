"use client";

import { Extension } from "@tiptap/core";
import Suggestion from "@tiptap/suggestion";
import { ReactRenderer } from "@tiptap/react";
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useState,
} from "react";
import {
  BookOpen,
  MapPin,
  Sparkles,
  Stars,
  Circle,
  Map,
  Image,
  Minus,
  Quote,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Table2,
  LayoutGrid,
  StickyNote,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { Editor, Range } from "@tiptap/core";
import { buildParanTable, generateParanNarrative } from "@/lib/generator/paran-helpers";
// EphemerisData type defined below — no import needed from @/types

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const editorStore = (editor: Editor): Record<string, any> =>
  editor.storage as unknown as Record<string, any>;

// ─── Planet Positions Table Helper ────────────────────────────────────────────

const PLANET_SYMBOLS: Record<string, string> = {
  sun: "☉", moon: "☽", mercury: "☿", venus: "♀", mars: "♂",
  jupiter: "♃", saturn: "♄", uranus: "♅", neptune: "♆", pluto: "⯓",
  north_node: "☊", chiron: "⚷",
};

const SIGN_NAMES: Record<string, string> = {
  aries: "Aries", taurus: "Taurus", gemini: "Gemini", cancer: "Cancer",
  leo: "Leo", virgo: "Virgo", libra: "Libra", scorpio: "Scorpio",
  sagittarius: "Sagittarius", capricorn: "Capricorn", aquarius: "Aquarius", pisces: "Pisces",
};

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

const ZODIAC_ORDER = [
  "aries", "taurus", "gemini", "cancer", "leo", "virgo",
  "libra", "scorpio", "sagittarius", "capricorn", "aquarius", "pisces",
];

// Derive sign, degree, minute from ecliptic longitude (0-360)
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

// Derive whole-sign house from longitude and house cusps
function getWholeSignHouse(longitude: number, ascLongitude: number) {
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

export function buildPlanetTableContent(data: EphemerisData) {
  const { positions, houses } = data;

  const headerRow = {
    type: "tableRow",
    content: [headerCell("Planet"), headerCell("Sign"), headerCell("Degree"), headerCell("House")],
  };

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

// ─── Essential Dignities Calculator ──────────────────────────────────────────

// Traditional rulership tables (sign index 0=aries..11=pisces)
const RULERS: Record<string, string[]> = {
  // planet → signs it rules
  sun: ["leo"], moon: ["cancer"], mercury: ["gemini", "virgo"],
  venus: ["taurus", "libra"], mars: ["aries", "scorpio"],
  jupiter: ["sagittarius", "pisces"], saturn: ["capricorn", "aquarius"],
};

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

// Dorothean triplicity rulers — full 3-tier (day, night, participating).
// The participating ruler co-rules the triplicity regardless of sect, which is
// why a planet like Moon-in-water gets credit even on a night chart where Mars
// is the sect ruler. Astrogold uses the same 3-tier table by default.
const TRIPLICITIES_DAY: Record<string, string> = {
  aries: "sun", leo: "sun", sagittarius: "sun",            // fire
  taurus: "venus", virgo: "venus", capricorn: "venus",      // earth
  gemini: "saturn", libra: "saturn", aquarius: "saturn",    // air
  cancer: "venus", scorpio: "venus", pisces: "venus",       // water
};

const TRIPLICITIES_NIGHT: Record<string, string> = {
  aries: "jupiter", leo: "jupiter", sagittarius: "jupiter", // fire
  taurus: "moon", virgo: "moon", capricorn: "moon",         // earth
  gemini: "mercury", libra: "mercury", aquarius: "mercury", // air
  cancer: "mars", scorpio: "mars", pisces: "mars",          // water
};

const TRIPLICITIES_PARTICIPATING: Record<string, string> = {
  aries: "saturn", leo: "saturn", sagittarius: "saturn",    // fire
  taurus: "mars", virgo: "mars", capricorn: "mars",         // earth
  gemini: "jupiter", libra: "jupiter", aquarius: "jupiter", // air
  cancer: "moon", scorpio: "moon", pisces: "moon",          // water
};

// Determine sect: day chart if Sun is above horizon (houses 7-12)
function isDayChart(data: EphemerisData): boolean {
  const sun = data.positions.find(p => p.name.toLowerCase() === "sun");
  if (!sun) return true; // default to day
  const house = getWholeSignHouse(sun.longitude, data.houses.asc);
  return house >= 7; // houses 7-12 = above horizon
}

// Ptolemaic term rulers (Tetrabiblos) — matches Astrogold's default table.
// Format: [endDegree, ruler][] for each sign.
const TERMS: Record<string, [number, string][]> = {
  aries:       [[6,"jupiter"],[14,"venus"],[21,"mercury"],[26,"mars"],[30,"saturn"]],
  taurus:      [[8,"venus"],[15,"mercury"],[22,"jupiter"],[26,"saturn"],[30,"mars"]],
  gemini:      [[7,"mercury"],[14,"jupiter"],[21,"venus"],[25,"saturn"],[30,"mars"]],
  cancer:      [[6,"mars"],[13,"jupiter"],[20,"mercury"],[27,"venus"],[30,"saturn"]],
  leo:         [[6,"saturn"],[13,"mercury"],[19,"venus"],[25,"jupiter"],[30,"mars"]],
  virgo:       [[7,"mercury"],[17,"venus"],[21,"jupiter"],[28,"mars"],[30,"saturn"]],
  libra:       [[6,"saturn"],[11,"venus"],[19,"jupiter"],[24,"mercury"],[30,"mars"]],
  scorpio:     [[6,"mars"],[14,"jupiter"],[21,"venus"],[27,"mercury"],[30,"saturn"]],
  sagittarius: [[8,"jupiter"],[14,"venus"],[19,"mercury"],[25,"saturn"],[30,"mars"]],
  capricorn:   [[6,"venus"],[12,"mercury"],[19,"jupiter"],[25,"mars"],[30,"saturn"]],
  aquarius:    [[6,"saturn"],[12,"mercury"],[20,"venus"],[25,"jupiter"],[30,"mars"]],
  pisces:      [[8,"venus"],[14,"jupiter"],[20,"mercury"],[26,"mars"],[30,"saturn"]],
};

// Face (decan) rulers — Chaldean order cycling through signs
const FACE_SEQUENCE = ["mars","sun","venus","mercury","moon","saturn","jupiter"];
function getFaceRuler(signIndex: number, degree: number): string {
  const decan = Math.floor(degree / 10); // 0, 1, or 2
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

const ASPECT_LABELS: Record<string, string> = {
  conjunction: "conjunction",
  opposition: "opposition",
  trine: "trine",
  square: "square",
  sextile: "sextile",
  quincunx: "quincunx",
};

const ASPECT_DESCRIPTIONS: Record<string, string> = {
  conjunction: "A conjunction concentrates the two planetary functions into one field. Read it as emphasis, fusion, and a place where the chart speaks with one voice.",
  opposition: "An opposition creates a visible axis of tension and awareness. Read it as polarity, projection, negotiation, and the need to hold both ends consciously.",
  trine: "A trine shows ease, continuity, and natural fluency. Read it as a supportive current that can become a gift when it is used intentionally.",
  square: "A square creates friction that demands movement. Read it as a growth edge, pressure point, and source of productive conflict.",
  sextile: "A sextile offers opportunity through participation. Read it as a cooperative channel that opens when the person chooses to engage it.",
  quincunx: "A quincunx asks for adjustment between energies that do not easily see each other. Read it as refinement, recalibration, and embodied learning over time.",
};

export const MAJOR_ASPECT_TYPES = Object.keys(ASPECT_DESCRIPTIONS);

export function buildMajorAspectsProseContent(aspects: EphemerisAspect[]) {
  const majorTypes = new Set(Object.keys(ASPECT_DESCRIPTIONS));
  const rows = aspects
    .filter((aspect) => majorTypes.has(aspect.type))
    .slice()
    .sort((a, b) => Math.abs(a.orb) - Math.abs(b.orb));

  return {
    type: "proseOutputGroup",
    attrs: { kind: "major-aspects", title: "Major aspects" },
    content: [
      {
        type: "heading",
        attrs: { level: 3 },
        content: [{ type: "text", text: "Major aspects" }],
      },
      ...(rows.length
        ? rows.flatMap((aspect) => {
            const planetA = aspect.planet1 ?? aspect.planetA ?? "Planet";
            const planetB = aspect.planet2 ?? aspect.planetB ?? "Planet";
            const title = `${planetDisplayName(planetA)} ${ASPECT_LABELS[aspect.type] ?? aspect.type} ${planetDisplayName(planetB)}`;
            return [
              {
                type: "paragraph",
                content: [
                  { type: "text", text: title, marks: [{ type: "bold" }] },
                  { type: "text", text: ` — ${Math.abs(aspect.orb).toFixed(2)}° orb${aspect.applying === undefined ? "" : aspect.applying ? ", applying" : ", separating"}.` },
                ],
              },
              {
                type: "paragraph",
                content: [{ type: "text", text: ASPECT_DESCRIPTIONS[aspect.type] }],
              },
            ];
          })
        : [{ type: "paragraph", content: [{ type: "text", text: "No major aspects found in the stored chart data." }] }]),
    ],
  };
}

const DIGNITY_PLANETS = ["moon","sun","mercury","venus","mars","jupiter","saturn"];

interface DignityRow {
  planet: string;
  sign: string;
  degree: number;
  ruler: string;
  exalt: string;
  trip: string;
  term: string;
  face: string;
  detri: string;
  fall: string;
  score: number;
  isPeregrine: boolean;
}

type DignityType = "ruler" | "exalt" | "trip" | "term" | "face";

// Returns true if `planet` holds the given dignity at (sign, degree) under the
// chart's sect. Trip checks both the sect-matching ruler and the participating
// ruler (3-tier Dorothean).
function holdsDignity(
  type: DignityType,
  planet: string,
  sign: string,
  degree: number,
  dayChart: boolean
): boolean {
  switch (type) {
    case "ruler":
      return (RULERS[planet] || []).includes(sign);
    case "exalt":
      return EXALTATIONS[planet] === sign;
    case "trip": {
      const sect = (dayChart ? TRIPLICITIES_DAY : TRIPLICITIES_NIGHT)[sign] || "";
      const part = TRIPLICITIES_PARTICIPATING[sign] || "";
      return sect === planet || part === planet;
    }
    case "term":
      return getTermRuler(sign, degree) === planet;
    case "face": {
      const signIndex = ZODIAC_ORDER.indexOf(sign);
      return getFaceRuler(signIndex, degree) === planet;
    }
  }
}

function calculateDignities(data: EphemerisData): DignityRow[] {
  const dayChart = isDayChart(data);

  // Pre-resolve every visible planet's location once for MR cross-checks.
  const placements: Record<string, { sign: string; degree: number }> = {};
  for (const p of data.positions) {
    const key = p.name.toLowerCase();
    if (!DIGNITY_PLANETS.includes(key)) continue;
    const { sign, degree } = longitudeToSign(p.longitude);
    placements[key] = { sign, degree };
  }

  return DIGNITY_PLANETS.map(planetName => {
    const here = placements[planetName];
    if (!here) return null;
    const { sign, degree } = here;
    const signIndex = ZODIAC_ORDER.indexOf(sign);

    // Subject's own dignity status
    const isRuler = holdsDignity("ruler", planetName, sign, degree, dayChart);
    const isExalt = holdsDignity("exalt", planetName, sign, degree, dayChart);
    const isTrip  = holdsDignity("trip",  planetName, sign, degree, dayChart);
    const isTerm  = holdsDignity("term",  planetName, sign, degree, dayChart);
    const isFace  = holdsDignity("face",  planetName, sign, degree, dayChart);
    const isDetri = (DETRIMENTS[planetName] || []).includes(sign);
    const isFall  = FALLS[planetName] === sign;

    // Mutual reception: per dignity type, true iff some other planet Q sits in
    // a position where `planetName` holds that dignity AND Q holds the same
    // dignity at `planetName`'s position. For trip we additionally require
    // the SAME tier on both ends (sect-with-sect or participating-with-
    // participating) — mixed-tier trip exchanges aren't counted as MR by
    // Astrogold.
    const mr = { ruler: false, exalt: false, trip: false, term: false, face: false };
    const tripTierAt = (p: string, s: string): "sect" | "part" | null => {
      const sect = (dayChart ? TRIPLICITIES_DAY : TRIPLICITIES_NIGHT)[s] || "";
      if (sect === p) return "sect";
      if ((TRIPLICITIES_PARTICIPATING[s] || "") === p) return "part";
      return null;
    };
    for (const other of DIGNITY_PLANETS) {
      if (other === planetName) continue;
      const otherPos = placements[other];
      if (!otherPos) continue;
      for (const t of ["ruler", "exalt", "term", "face"] as const) {
        if (
          holdsDignity(t, planetName, otherPos.sign, otherPos.degree, dayChart) &&
          holdsDignity(t, other, sign, degree, dayChart)
        ) {
          mr[t] = true;
        }
      }
      const subTier = tripTierAt(planetName, otherPos.sign);
      const otherTier = tripTierAt(other, sign);
      if (subTier && otherTier && subTier === otherTier) mr.trip = true;
    }

    // Score: essential dignity + mutual reception bonus + debility.
    let score = 0;
    if (isRuler) score += 5;
    if (isExalt) score += 4;
    if (isTrip)  score += 3;
    if (isTerm)  score += 2;
    if (isFace)  score += 1;
    if (mr.ruler) score += 5;
    if (mr.exalt) score += 4;
    if (mr.trip)  score += 3;
    if (mr.term)  score += 2;
    if (mr.face)  score += 1;
    if (isDetri) score -= 5;
    if (isFall)  score -= 4;

    // Peregrine: a planet with no essential dignity AND no mutual reception
    // AND no detriment/fall scores -5 by default. Detriment/fall pre-empt the
    // peregrine state (a debilitated planet isn't merely "wandering").
    const hasPositive = isRuler || isExalt || isTrip || isTerm || isFace;
    const hasMR = mr.ruler || mr.exalt || mr.trip || mr.term || mr.face;
    const isPeregrine = !hasPositive && !hasMR && !isDetri && !isFall;
    if (isPeregrine) score = -5;

    // Cell display: identify the planet that holds each dignity at this sign,
    // then format with "+" if the subject is the holder and " m" if there's
    // a mutual reception detected for that dignity.
    const rulerOf = Object.entries(RULERS).find(([, signs]) => signs.includes(sign))?.[0] || "";
    const exaltOf = Object.entries(EXALTATIONS).find(([, s]) => s === sign)?.[0] || "";
    const sectTrip = (dayChart ? TRIPLICITIES_DAY : TRIPLICITIES_NIGHT)[sign] || "";
    const partTrip = TRIPLICITIES_PARTICIPATING[sign] || "";
    // If subject is the participating (and not the sect) ruler, surface the
    // subject in the column so readers see who's getting the +3.
    const tripDisplay =
      planetName === partTrip && planetName !== sectTrip ? partTrip : sectTrip;
    const termRuler = getTermRuler(sign, degree);
    const faceRuler = getFaceRuler(signIndex, degree);
    const detriOf = Object.entries(DETRIMENTS).find(([, signs]) => signs.includes(sign))?.[0] || "";
    const fallOf = Object.entries(FALLS).find(([, s]) => s === sign)?.[0] || "";

    function fmt(holder: string, plus: boolean, mutual: boolean): string {
      const sym = PLANET_SYMBOLS[holder];
      if (!sym) return "—";
      return `${sym}${plus ? "+" : ""}${mutual ? " m" : ""}`;
    }

    return {
      planet: planetName,
      sign,
      degree,
      ruler: fmt(rulerOf, isRuler, mr.ruler),
      exalt: fmt(exaltOf, isExalt, mr.exalt),
      trip:  fmt(tripDisplay, isTrip, mr.trip),
      term:  fmt(termRuler, isTerm, mr.term),
      face:  fmt(faceRuler, isFace, mr.face),
      detri: fmt(detriOf, isDetri, false),
      fall:  fmt(fallOf, isFall, false),
      score,
      isPeregrine,
    };
  }).filter((r): r is DignityRow => r !== null);
}

function buildDignitiesTableContent(data: EphemerisData) {
  const rows = calculateDignities(data);

  const headerRow = {
    type: "tableRow",
    content: ["Point", "Ruler", "Exalt", "Trip", "Term", "Face", "Detri", "Fall", "Score"]
      .map(t => headerCell(t)),
  };

  const bodyRows = rows.map(r => ({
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
      cell(`${r.score >= 0 ? `+${r.score}` : String(r.score)}${r.isPeregrine ? "p" : ""}`),
    ],
  }));

  return {
    type: "table",
    content: [headerRow, ...bodyRows],
  };
}

// ─── Command Definitions ─────────────────────────────────────────────────────

export interface SlashCommandItem {
  id: string;
  label: string;
  description: string;
  icon: LucideIcon;
  command: (args: { editor: Editor; range: Range }) => void;
}

export const COMMANDS: SlashCommandItem[] = [
  {
    id: "heading1",
    label: "Heading 1",
    description: "Large section heading",
    icon: Heading1,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).setHeading({ level: 1 }).run();
    },
  },
  {
    id: "heading2",
    label: "Heading 2",
    description: "Medium section heading",
    icon: Heading2,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).setHeading({ level: 2 }).run();
    },
  },
  {
    id: "heading3",
    label: "Heading 3",
    description: "Small section heading",
    icon: Heading3,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).setHeading({ level: 3 }).run();
    },
  },
  {
    id: "bulletList",
    label: "Bullet List",
    description: "Simple bullet list",
    icon: List,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).toggleBulletList().run();
    },
  },
  {
    id: "numberedList",
    label: "Numbered List",
    description: "Numbered list",
    icon: ListOrdered,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).toggleOrderedList().run();
    },
  },
  {
    id: "table",
    label: "Table",
    description: "Insert a table",
    icon: Table2,
    command: ({ editor, range }: { editor: Editor; range: Range }) => {
      editor.chain().focus().deleteRange(range).insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
    },
  },
  {
    id: "macro",
    label: "Interpretation",
    description: "Insert from your library",
    icon: BookOpen,
    command: ({ editor, range }) => {
      // Delete the slash command text, then signal the macro picker to open
      editor.chain().focus().deleteRange(range).run();
      // Signal MacroPickerModal via macroBlock extension storage
      const storage = (editor.storage as unknown as Record<string, Record<string, unknown>>)["macroBlock"];
      if (storage) storage["showPicker"] = true;
      // Dispatch a custom event so Editor.tsx can open the modal
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("tiptap:open-macro-picker"));
      }
    },
  },
  {
    id: "place",
    label: "ACG Lines & Cities",
    description: "Table of astrocartography lines with nearby cities",
    icon: MapPin,
    command: ({ editor, range }: { editor: Editor; range: Range }) => {
      editor.chain().focus().deleteRange(range).run();
      if (editorStore(editor)["writingMode"]?.enabled) {
        window.dispatchEvent(new CustomEvent("tiptap:chart-command", { detail: { type: "place" } }));
        return;
      }

      const personId =
        editorStore(editor)["chartBlock"]?.personId
        ?? editorStore(editor)["mapBlock"]?.personId
        ?? null;

      if (!personId) {
        editor.chain().focus().insertContent({
          type: "paragraph",
          content: [{ type: "text", text: "⚠ No person linked." }],
        }).run();
        return;
      }

      // Insert loading placeholder and remember its position
      editor.chain().focus().insertContent({
        type: "paragraph",
        content: [{ type: "text", text: "Loading ACG lines & cities…" }],
      }).run();
      const loadingPos = editor.state.selection.from;

      const editorRef = editor;
      setTimeout(async () => {
        // Helper: delete the loading paragraph before inserting real content
        const deleteLoading = () => {
          let found: { from: number; to: number } | null = null;
          editorRef.state.doc.descendants((node, pos) => {
            if (!found && node.isTextblock && node.textContent === "Loading ACG lines & cities…") {
              found = { from: pos, to: pos + node.nodeSize };
            }
            return !found;
          });
          if (found) editorRef.chain().focus().deleteRange(found).run();
        };

        try {
          // 1. Fetch ACG lines
          const linesRes = await fetch(`/api/maps/lines/${personId}`);
          if (!linesRes.ok) throw new Error("Could not fetch ACG lines");
          const linesData = await linesRes.json() as { lines: Array<{ planet: string; lineType: string; coordinates: [number, number][] }> };

          // 2. For each line, fetch nearby cities (in parallel, batched)
          const lineResults: Array<{ planet: string; lineType: string; cities: string[] }> = [];

          // Process lines in parallel batches of 8
          const lines = linesData.lines;
          const batchSize = 8;
          for (let i = 0; i < lines.length; i += batchSize) {
            const batch = lines.slice(i, i + batchSize);
            const results = await Promise.all(
              batch.map(async (line) => {
                try {
                  const cityRes = await fetch("/api/cities/near-line", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      queryType: "acg-line",
                      coordinates: line.coordinates,
                    }),
                  });
                  if (!cityRes.ok) return { planet: line.planet, lineType: line.lineType, cities: [] as string[] };
                  const cityData = await cityRes.json() as { clusters: Array<{ cities: Array<{ name: string; country: string; isSpiritualSite: boolean }> }> };
                  const allCities = cityData.clusters.flatMap(c => c.cities);
                  // Take top 5 cities, mark spiritual sites with ✦
                  const cityNames = allCities.slice(0, 5).map(c =>
                    c.isSpiritualSite ? `✦ ${c.name}, ${c.country}` : `${c.name}, ${c.country}`
                  );
                  return { planet: line.planet, lineType: line.lineType, cities: cityNames };
                } catch {
                  return { planet: line.planet, lineType: line.lineType, cities: [] as string[] };
                }
              })
            );
            lineResults.push(...results);
          }

          // 3. Filter out lines with no cities and build table
          const withCities = lineResults.filter(r => r.cities.length > 0);

          deleteLoading();

          if (withCities.length === 0) {
            editorRef.commands.insertContent("⚠ No cities found near any ACG lines.");
            return;
          }

          const headerRow = {
            type: "tableRow",
            content: [headerCell("Line"), headerCell("Angle"), headerCell("Nearby Cities")],
          };

          const rows = withCities.map(r => {
            const planetKey = r.planet.toLowerCase();
            const symbol = PLANET_SYMBOLS[planetKey] || "";
            const name = r.planet.charAt(0).toUpperCase() + r.planet.slice(1);
            return {
              type: "tableRow",
              content: [
                cell(`${symbol} ${name}`),
                cell(r.lineType),
                cell(r.cities.join(" · ")),
              ],
            };
          });

          editorRef.commands.insertContent({
            type: "table",
            content: [headerRow, ...rows],
          });
        } catch (err) {
          deleteLoading();
          editorRef.commands.insertContent(`⚠ Error: ${err instanceof Error ? err.message : String(err)}`);
        }
      }, 100);
    },
  },
  {
    id: "parans",
    label: "Paran Contacts",
    description: "Table of paran contacts with interpretive notes",
    icon: Stars,
    command: ({ editor, range }: { editor: Editor; range: Range }) => {
      editor.chain().focus().deleteRange(range).run();
      if (editorStore(editor)["writingMode"]?.enabled) {
        window.dispatchEvent(new CustomEvent("tiptap:chart-command", { detail: { type: "parans" } }));
        return;
      }

      const personId =
        editorStore(editor)["chartBlock"]?.personId
        ?? editorStore(editor)["mapBlock"]?.personId
        ?? null;

      if (!personId) {
        editor.chain().focus().insertContent({
          type: "paragraph",
          content: [{ type: "text", text: "⚠ No person linked." }],
        }).run();
        return;
      }

      editor.chain().focus().insertContent({
        type: "paragraph",
        content: [{ type: "text", text: "Loading parans..." }],
      }).run();

      const editorRef = editor;
      setTimeout(async () => {
        const deleteLoading = () => {
          let found: { from: number; to: number } | null = null;
          editorRef.state.doc.descendants((node, pos) => {
            if (!found && node.isTextblock && node.textContent === "Loading parans...") {
              found = { from: pos, to: pos + node.nodeSize };
            }
            return !found;
          });
          if (found) editorRef.chain().focus().deleteRange(found).run();
        };

        try {
          const res = await fetch(`/api/parans/${personId}`);
          if (!res.ok) {
            deleteLoading();
            editorRef.commands.insertContent({
              type: "paragraph",
              content: [{ type: "text", text: "⚠ Parans not calculated yet. Use the chart settings to calculate parans first." }],
            });
            return;
          }

          const { parans } = await res.json() as { parans: Parameters<typeof buildParanTable>[0] };

          if (!parans || parans.length === 0) {
            deleteLoading();
            editorRef.commands.insertContent({
              type: "paragraph",
              content: [{ type: "text", text: "No parans found for this chart." }],
            });
            return;
          }

          deleteLoading();

          // Build all content as a single array so TipTap inserts them as
          // siblings — inserting one-by-one would place paragraphs inside
          // the table because the cursor lands inside it after table insertion.
          const contentNodes: Array<Record<string, unknown>> = [
            buildParanTable(parans),
            { type: "paragraph" },
          ];

          // Narrative paragraphs — limit to first 20 to avoid flooding
          const subset = parans.slice(0, 20);
          for (const hit of subset) {
            contentNodes.push({
              type: "paragraph",
              content: [{ type: "text", text: generateParanNarrative(hit) }],
            });
          }

          editorRef.commands.insertContent(contentNodes);
        } catch (err) {
          deleteLoading();
          editorRef.commands.insertContent({
            type: "paragraph",
            content: [{ type: "text", text: `⚠ Error loading parans: ${err instanceof Error ? err.message : String(err)}` }],
          });
        }
      }, 100);
    },
  },
  {
    id: "lineCallout",
    label: "Line Callout",
    description: "ACG line with cities and interpretation",
    icon: Sparkles,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).run();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("tiptap:open-line-picker"));
      }
    },
  },
  {
    id: "placeCallout",
    label: "Place Callout",
    description: "Location with nearby ACG lines",
    icon: MapPin,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).run();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("tiptap:open-place-picker"));
      }
    },
  },
  {
    id: "chart",
    label: "Birth Chart",
    description: "Insert natal wheel",
    icon: Circle,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).run();
      if (editorStore(editor)["writingMode"]?.enabled) {
        window.dispatchEvent(new CustomEvent("tiptap:chart-command", { detail: { type: "chart" } }));
        return;
      }
      // personId stored in editor's chartBlock extension storage
      const personId =
        ((editor.storage as unknown as Record<string, { personId?: string }>)["chartBlock"])
          ?.personId ?? null;
      editor
        .chain()
        .focus()
        .insertContent({
          type: "chartBlock",
          attrs: { personId, caption: "" },
        })
        .run();
    },
  },
  {
    id: "sr_chart",
    label: "SR Chart",
    description: "Insert Solar Return chart wheel",
    icon: Stars,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).run();
      window.dispatchEvent(
        new CustomEvent("tiptap:sr-command", { detail: { type: "sr_chart" } })
      );
    },
  },
  {
    id: "sr_biwheel",
    label: "SR Biwheel",
    description: "Insert natal × Solar Return biwheel",
    icon: Stars,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).run();
      window.dispatchEvent(
        new CustomEvent("tiptap:sr-command", { detail: { type: "sr_biwheel" } })
      );
    },
  },
  {
    id: "planetPositions",
    label: "Planet Positions",
    description: "Table of natal planet placements",
    icon: LayoutGrid,
    command: ({ editor, range }: { editor: Editor; range: Range }) => {
      editor.chain().focus().deleteRange(range).run();
      if (editorStore(editor)["writingMode"]?.enabled) {
        window.dispatchEvent(new CustomEvent("tiptap:chart-command", { detail: { type: "planetPositions" } }));
        return;
      }

      // Get personId — try chartBlock first, then mapBlock as fallback
      const personId =
        editorStore(editor)["chartBlock"]?.personId
        ?? editorStore(editor)["mapBlock"]?.personId
        ?? null;

      if (!personId) {
        editor.chain().focus().insertContent({
          type: "paragraph",
          content: [{ type: "text", text: "⚠ No person linked — planet positions unavailable." }],
        }).run();
        return;
      }

      editor.chain().focus().insertContent({
        type: "paragraph",
        content: [{ type: "text", text: "Loading planet positions…" }],
      }).run();

      const editorRef = editor;
      setTimeout(async () => {
        const deleteLoading = () => {
          let found: { from: number; to: number } | null = null;
          editorRef.state.doc.descendants((node, pos) => {
            if (!found && node.isTextblock && node.textContent === "Loading planet positions…") {
              found = { from: pos, to: pos + node.nodeSize };
            }
            return !found;
          });
          if (found) editorRef.chain().focus().deleteRange(found).run();
        };

        try {
          const res = await fetch(`/api/people/${personId}/chart-data`);
          if (!res.ok) {
            deleteLoading();
            editorRef.commands.insertContent(`⚠ Chart data fetch failed: ${res.status}`);
            return;
          }
          const data = await res.json() as EphemerisData;
          if (!data.positions || !Array.isArray(data.positions)) {
            deleteLoading();
            editorRef.commands.insertContent(`⚠ No positions array. Keys: ${Object.keys(data).join(", ")}`);
            return;
          }
          deleteLoading();
          editorRef.commands.insertContent(buildPlanetTableContent(data));
        } catch (err) {
          deleteLoading();
          editorRef.commands.insertContent(`⚠ Error: ${err instanceof Error ? err.message : String(err)}`);
        }
      }, 100);
    },
  },
  {
    id: "sr_planet_positions",
    label: "SR Planet Positions",
    description: "Table of Solar Return planet placements",
    icon: LayoutGrid,
    command: ({ editor, range }: { editor: Editor; range: Range }) => {
      editor.chain().focus().deleteRange(range).run();
      window.dispatchEvent(new CustomEvent("tiptap:sr-command", { detail: { type: "sr_planet_positions" } }));
    },
  },
  {
    id: "majorAspects",
    label: "Major Aspects",
    description: "Editable prose for natal major aspects",
    icon: Sparkles,
    command: ({ editor, range }: { editor: Editor; range: Range }) => {
      editor.chain().focus().deleteRange(range).run();
      if (editorStore(editor)["writingMode"]?.enabled) {
        window.dispatchEvent(new CustomEvent("tiptap:chart-command", { detail: { type: "majorAspects" } }));
        return;
      }

      const personId =
        editorStore(editor)["chartBlock"]?.personId
        ?? editorStore(editor)["mapBlock"]?.personId
        ?? null;

      if (!personId) {
        editor.chain().focus().insertContent({
          type: "paragraph",
          content: [{ type: "text", text: "⚠ No person linked — major aspects unavailable." }],
        }).run();
        return;
      }

      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("tiptap:open-major-aspect-selection", {
          detail: { personId },
        }));
      }
    },
  },
  {
    id: "reportNotes",
    label: "Report Notes",
    description: "Insert private practitioner note block",
    icon: StickyNote,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).run();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("tiptap:insert-report-notes"));
      }
    },
  },
  {
    id: "dignities",
    label: "Essential Dignities",
    description: "Table of planetary dignities and scores",
    icon: LayoutGrid,
    command: ({ editor, range }: { editor: Editor; range: Range }) => {
      editor.chain().focus().deleteRange(range).run();
      if (editorStore(editor)["writingMode"]?.enabled) {
        window.dispatchEvent(new CustomEvent("tiptap:chart-command", { detail: { type: "dignities" } }));
        return;
      }

      const personId =
        editorStore(editor)["chartBlock"]?.personId
        ?? editorStore(editor)["mapBlock"]?.personId
        ?? null;

      if (!personId) {
        editor.chain().focus().insertContent({
          type: "paragraph",
          content: [{ type: "text", text: "⚠ No person linked — dignities unavailable." }],
        }).run();
        return;
      }

      editor.chain().focus().insertContent({
        type: "paragraph",
        content: [{ type: "text", text: "Loading dignities…" }],
      }).run();

      const editorRef = editor;
      setTimeout(async () => {
        const deleteLoading = () => {
          let found: { from: number; to: number } | null = null;
          editorRef.state.doc.descendants((node, pos) => {
            if (!found && node.isTextblock && node.textContent === "Loading dignities…") {
              found = { from: pos, to: pos + node.nodeSize };
            }
            return !found;
          });
          if (found) editorRef.chain().focus().deleteRange(found).run();
        };

        try {
          const res = await fetch(`/api/people/${personId}/chart-data`);
          if (!res.ok) {
            deleteLoading();
            editorRef.commands.insertContent(`⚠ Chart data fetch failed: ${res.status}`);
            return;
          }
          const data = await res.json() as EphemerisData;
          if (!data.positions || !Array.isArray(data.positions)) {
            deleteLoading();
            editorRef.commands.insertContent(`⚠ No positions in chart data`);
            return;
          }
          deleteLoading();
          editorRef.commands.insertContent(buildDignitiesTableContent(data));
        } catch (err) {
          deleteLoading();
          editorRef.commands.insertContent(`⚠ Error: ${err instanceof Error ? err.message : String(err)}`);
        }
      }, 100);
    },
  },
  {
    id: "map",
    label: "Astro Map",
    description: "Insert regional map",
    icon: Map,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).run();
      if (editorStore(editor)["writingMode"]?.enabled) {
        window.dispatchEvent(new CustomEvent("tiptap:chart-command", { detail: { type: "map" } }));
        return;
      }
      const personId =
        ((editor.storage as unknown as Record<string, { personId?: string }>)["mapBlock"])
          ?.personId ?? null;
      editor
        .chain()
        .focus()
        .insertContent({
          type: "mapBlock",
          attrs: {
            variant: "regional",
            caption: "",
            personId,
            mapState: {
              variant: "regional",
              viewport: { center: [0, 30], zoom: 6, bearing: 0, pitch: 0 },
              lines: [],
              style: {
                baseStyle: "dataviz-dark",
                lineOpacity: 0.8,
              },
              staticImage: null,
            },
          },
        })
        .run();
    },
  },
  // /worldmap deprecated 2026-05-18 — the flat-projection ACG renderer
  // produces line-density and projection artifacts (high-latitude wrap,
  // MC/IC curve spirals near South America). Hidden from the palette
  // until a rendering spike lands. The mapBlock variant: "world" path
  // stays available for the report generator; only the slash trigger is
  // gone.
  {
    id: "image",
    label: "Image",
    description: "Upload an image",
    icon: Image,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).run();
      const input = document.createElement("input");
      input.type = "file";
      input.accept = "image/jpeg,image/png,image/webp,image/gif";
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) return;
        const fd = new FormData();
        fd.append("file", file);
        try {
          const res = await fetch("/api/images", { method: "POST", body: fd });
          if (res.ok) {
            const { url, alt } = await res.json();
            editor.chain().focus().insertContent({
              type: "imageBlock",
              attrs: { src: url, alt, caption: "" },
            }).run();
          }
        } catch {
          // silently fail — user can try again
        }
      };
      input.click();
    },
  },
  {
    id: "divider",
    label: "Divider",
    description: "Horizontal rule",
    icon: Minus,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).setHorizontalRule().run();
    },
  },
  {
    id: "quote",
    label: "Quote",
    description: "Block quote",
    icon: Quote,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).setBlockquote().run();
    },
  },
  // ─── Phase 10 macros (MAC-01..05) ──────────────────────────────────────────
  {
    id: "transits",
    label: "Transits",
    description: "Sky positions at a chosen moment",
    icon: Stars,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).run();
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("tiptap:open-moment-config", {
            detail: { macro: "transits" },
          })
        );
      }
    },
  },
  {
    id: "aspects",
    label: "Aspects",
    description: "In-sky aspects at a chosen moment",
    icon: Sparkles,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).run();
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("tiptap:open-moment-config", {
            detail: { macro: "aspects" },
          })
        );
      }
    },
  },
  {
    id: "lunation",
    label: "Lunation",
    description: "New/full moon and phase context",
    icon: Circle,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).run();
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("tiptap:open-moment-config", {
            detail: { macro: "lunation" },
          })
        );
      }
    },
  },
  {
    id: "transitsTo",
    label: "Transits to natal",
    description: "Aspects from sky to a person's natal placements",
    icon: Stars,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).run();
      if (typeof window === "undefined") return;
      // Surface-context branch: Writing opens ChartContextPickerModal first via
      // tiptap:chart-command (Editor.tsx adds a transitsTo case in the switch).
      // Report goes direct to the popover with the implicit subject person.
      // MacroSurfaceStorage is registered by Editor.tsx (plan 10-02).
      const surface = editorStore(editor)["macroSurface"] as
        | { editorSurface?: "report" | "writing"; reportSubjectPersonId?: string | null }
        | undefined;
      if (surface?.editorSurface === "writing") {
        window.dispatchEvent(
          new CustomEvent("tiptap:chart-command", {
            detail: { type: "transitsTo" },
          })
        );
        return;
      }
      window.dispatchEvent(
        new CustomEvent("tiptap:open-moment-config", {
          detail: {
            macro: "transitsTo",
            personId: surface?.reportSubjectPersonId ?? null,
          },
        })
      );
    },
  },
  {
    id: "biwheelTransit",
    label: "Biwheel (natal × transit)",
    description: "Natal chart wheel with transit planets in the outer ring",
    icon: Stars,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).run();
      if (typeof window === "undefined") return;
      // Person-only macro. Writing opens ChartContextPickerModal first; Report
      // uses the implicit subject person.
      const surface = editorStore(editor)["macroSurface"] as
        | { editorSurface?: "report" | "writing"; reportSubjectPersonId?: string | null }
        | undefined;
      if (surface?.editorSurface === "writing") {
        window.dispatchEvent(
          new CustomEvent("tiptap:chart-command", {
            detail: { type: "biwheelTransit" },
          })
        );
        return;
      }
      window.dispatchEvent(
        new CustomEvent("tiptap:open-moment-config", {
          detail: {
            macro: "biwheelTransit",
            personId: surface?.reportSubjectPersonId ?? null,
          },
        })
      );
    },
  },
];

// ─── Palette Component ────────────────────────────────────────────────────────

interface SlashCommandListProps {
  items: SlashCommandItem[];
  command: (item: SlashCommandItem) => void;
}

interface SlashCommandListRef {
  onKeyDown: (event: KeyboardEvent) => boolean;
}

const SlashCommandList = forwardRef<SlashCommandListRef, SlashCommandListProps>(
  ({ items, command }, ref) => {
    const [selectedIndex, setSelectedIndex] = useState(0);

    useEffect(() => {
      setSelectedIndex(0);
    }, [items]);

    useImperativeHandle(ref, () => ({
      onKeyDown: (event: KeyboardEvent) => {
        if (event.key === "ArrowUp") {
          setSelectedIndex((prev) => (prev - 1 + items.length) % items.length);
          return true;
        }
        if (event.key === "ArrowDown") {
          setSelectedIndex((prev) => (prev + 1) % items.length);
          return true;
        }
        if (event.key === "Enter") {
          if (items[selectedIndex]) {
            command(items[selectedIndex]);
          }
          return true;
        }
        if (event.key === "Escape") {
          return true;
        }
        return false;
      },
    }));

    if (items.length === 0) return null;

    return (
      <div className="max-h-[min(60vh,420px)] w-72 overflow-y-auto overscroll-contain bg-background-primary border-4 border-border-black shadow-[6px_6px_0px_0px_#0A0A0A]">
        {items.map((item, index) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => command(item)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-left cursor-pointer border-b-2 border-border-black last:border-b-0 hover:bg-background-secondary transition-colors ${
                index === selectedIndex ? "bg-accent-yellow" : ""
              }`}
            >
              <Icon className="h-4 w-4 text-text-secondary flex-shrink-0" />
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-bold text-text-primary truncate">
                  {item.label}
                </span>
                <span className="text-xs text-text-secondary font-medium truncate">
                  {item.description}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    );
  }
);

SlashCommandList.displayName = "SlashCommandList";

// ─── TipTap Extension ─────────────────────────────────────────────────────────

export const SlashCommandExtension = Extension.create({
  name: "slashCommand",

  addOptions() {
    return {
      suggestion: {
        char: "/",
        command: ({
          editor,
          range,
          props,
        }: {
          editor: Editor;
          range: Range;
          props: SlashCommandItem;
        }) => {
          props.command({ editor, range });
        },
        items: ({ query }: { query: string }) =>
          COMMANDS.filter(
            (item) =>
              item.label.toLowerCase().includes(query.toLowerCase()) ||
              item.description.toLowerCase().includes(query.toLowerCase())
          ),
        render: () => {
          let component: ReactRenderer<SlashCommandListRef> | null = null;
          let popup: HTMLElement | null = null;
          let getClientRect: (() => DOMRect | null) | null = null;
          let scrollHandler: (() => void) | null = null;

          const updatePosition = () => {
            const rect = getClientRect?.();
            if (rect && popup) {
              popup.style.top = `${rect.bottom + 4}px`;
              popup.style.left = `${rect.left}px`;
            }
          };

          return {
            onStart: (props: {
              editor: Editor;
              clientRect?: (() => DOMRect | null) | null;
              items: SlashCommandItem[];
              command: (item: SlashCommandItem) => void;
            }) => {
              component = new ReactRenderer(SlashCommandList, {
                props,
                editor: props.editor,
              });

              popup = document.createElement("div");
              popup.style.position = "fixed";
              popup.style.zIndex = "9999";
              document.body.appendChild(popup);
              popup.appendChild(component.element as Element);

              getClientRect = props.clientRect ?? null;
              updatePosition();

              // Follow scroll
              const scrollEl = document.querySelector("main.flex-1.overflow-y-auto") || document.querySelector("main");
              scrollHandler = () => updatePosition();
              scrollEl?.addEventListener("scroll", scrollHandler, { passive: true });
              window.addEventListener("scroll", scrollHandler, { passive: true });
            },

            onUpdate: (props: {
              items: SlashCommandItem[];
              command: (item: SlashCommandItem) => void;
              clientRect?: (() => DOMRect | null) | null;
            }) => {
              component?.updateProps(props);
              getClientRect = props.clientRect ?? null;
              updatePosition();
            },

            onKeyDown: ({ event }: { event: KeyboardEvent }) => {
              if (event.key === "Escape") {
                if (popup) {
                  popup.style.display = "none";
                }
                return true;
              }
              return component?.ref?.onKeyDown(event) ?? false;
            },

            onExit: () => {
              // Clean up scroll listeners
              if (scrollHandler) {
                const scrollEl = document.querySelector("main.flex-1.overflow-y-auto") || document.querySelector("main");
                scrollEl?.removeEventListener("scroll", scrollHandler);
                window.removeEventListener("scroll", scrollHandler);
                scrollHandler = null;
              }
              if (popup) {
                popup.remove();
                popup = null;
              }
              getClientRect = null;
              component?.destroy();
              component = null;
            },
          };
        },
      },
    };
  },

  addProseMirrorPlugins() {
    return [
      Suggestion({
        editor: this.editor,
        ...this.options.suggestion,
      }),
    ];
  },
});
