export enum ParanType {
  Rise = 'Rise',
  Culminate = 'Culminate',
  Set = 'Set',
  AntiCulm = 'AntiCulm',
}

export interface ParanHitInfo {
  chartPoint1: string;       // First planet name (e.g., "Uranus")
  paranType1: ParanType;     // What angle the first planet contacts (e.g., "Set")
  chartPoint2: string;       // Second planet name (e.g., "Venus")
  paranType2: ParanType;     // What angle the second planet contacts (e.g., "AntiCulm")
  latitude: number;          // Geographic latitude where paran is exact
  longitude: number | null;  // Birth longitude passed through for map plotting; null if not applicable
  orb: number;               // Actual orb in degrees
  isExact: boolean;          // Whether orb < 0.05
}

export interface ParanRequest {
  birthUTC: string;
  lat: number;
  lng: number;
  orbDeg?: number;           // Default 1.0, range 0.1-2.0
  latLimit?: number;         // Default 66.5
}

export interface FixedStarEntry {
  name: string;              // Traditional name (e.g., "Regulus")
  sweId: string;             // Swiss Ephemeris lookup name (e.g., "Regulus")
  designation: string;       // Bayer/Flamsteed (e.g., "Alpha Leonis")
  magnitude: number;         // Visual magnitude
  nature: string;            // Traditional planetary nature (e.g., "Mars/Jupiter")
}
