// ─── Core Enums / Literals ────────────────────────────────────────────────────

export type Planet =
  | "sun"
  | "moon"
  | "mercury"
  | "venus"
  | "mars"
  | "jupiter"
  | "saturn"
  | "uranus"
  | "neptune"
  | "pluto"
  | "north_node"
  | "chiron";

export type ZodiacSign =
  | "aries"
  | "taurus"
  | "gemini"
  | "cancer"
  | "leo"
  | "virgo"
  | "libra"
  | "scorpio"
  | "sagittarius"
  | "capricorn"
  | "aquarius"
  | "pisces";

export type AspectType =
  | "conjunction"
  | "opposition"
  | "trine"
  | "square"
  | "sextile"
  | "quincunx"
  | "semisquare"
  | "sesquiquadrate";

// ─── Chart Data ───────────────────────────────────────────────────────────────

export interface PlanetPosition {
  name: Planet;
  sign: ZodiacSign;
  house: number; // 1-12
  degree: number; // 0-29
  minute: number;
  longitude: number; // 0-360, absolute ecliptic longitude
  speed: number; // degrees/day, negative = retrograde
  retrograde: boolean;
}

export interface HouseCusp {
  house: number; // 1-12
  sign: ZodiacSign;
  degree: number;
  longitude: number; // 0-360
}

export interface Aspect {
  planet1: Planet;
  planet2: Planet;
  type: AspectType;
  orb: number; // degrees from exact
  applying: boolean;
}

export interface ChartData {
  calculatedAt: string; // ISO timestamp
  planets: PlanetPosition[];
  houses: HouseCusp[];
  angles: {
    ascendant: { sign: ZodiacSign; degree: number; minute: number };
    midheaven: { sign: ZodiacSign; degree: number; minute: number };
    descendant: { sign: ZodiacSign; degree: number; minute: number };
    imumCoeli: { sign: ZodiacSign; degree: number; minute: number };
  };
  aspects: Aspect[];
}

// ─── Macro Types ──────────────────────────────────────────────────────────────

export interface MacroImage {
  id: string;
  url: string;
  caption?: string;
  role: "primary" | "secondary" | "inline";
  position?: "left" | "right"; // for two-column layout
}

export interface MacroTags {
  planets: Planet[];
  signs: ZodiacSign[];
  houses: number[]; // 1-12
  aspects: AspectType[];
  lineTypes: ("AC" | "DC" | "MC" | "IC")[];
}

// ─── Map Types ────────────────────────────────────────────────────────────────

export interface AstrocartographyLine {
  planet: Planet;
  lineType: "AC" | "DC" | "MC" | "IC";
  coordinates: [number, number][]; // pre-calculated [lng, lat] pairs
  color: string; // hex
  weight: number; // px
  dashed: boolean;
  label?: string;
  visible: boolean;
}

export interface MapMarker {
  position: [number, number]; // [lng, lat]
  label: string;
  note?: string;
}

export interface MapState {
  viewport: {
    center: [number, number]; // [lng, lat]
    zoom: number;
    bearing: number;
    pitch: number;
  };
  lines: AstrocartographyLine[];
  markers: MapMarker[];
  style: {
    baseStyle: string;
    lineOpacity: number;
    showLabels: boolean;
  };
  staticImage: {
    url: string;
    generatedAt: string;
    width: number;
    height: number;
  } | null;
}

// ─── TipTap Document ─────────────────────────────────────────────────────────

export type TipTapDoc = {
  type: "doc";
  content: unknown[];
};
