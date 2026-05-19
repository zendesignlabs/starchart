export interface ChartRequest {
  birthUTC: string;
  lat: number;
  lng: number;
}

export interface PlanetPosition {
  name: string;
  longitude: number;
  latitude: number;
  speed: number;
  retrograde: boolean;
}

export interface HouseData {
  cusps: number[];
  asc: number;
  mc: number;
}

export interface AspectEntry {
  planet1: string;
  planet2: string;
  type: string;
  orb: number;
}

export interface ChartData {
  positions: PlanetPosition[];
  houses: HouseData;
  aspects: AspectEntry[];
  calculatedAt: string;
}

export type AcgLines = Record<string, Array<[number, number]>>;

export const PLANET_NAMES = [
  'Sun',
  'Moon',
  'Mercury',
  'Venus',
  'Mars',
  'Jupiter',
  'Saturn',
  'Uranus',
  'Neptune',
  'Pluto',
  'Chiron',
  'NNode',
] as const;

export interface SolarReturnRequest {
  natalSunLongitude: number; // 0-360 degrees
  targetYear: number;        // calendar year (used for specific_year mode)
  mode: 'next' | 'nearest' | 'specific_year';
  lat: number;               // return location latitude
  lng: number;               // return location longitude
  searchFromUTC: string;     // ISO UTC string — "now" for next/nearest, Jan 1 for specific
}

export interface SolarReturnResponse {
  returnUTC: string;
  nextReturnUTC: string;
  positions: PlanetPosition[];
  houses: HouseData;
  aspects: AspectEntry[];
  calculatedAt: string;
}
