const DEG = Math.PI / 180;

export interface AngleContacts {
  riseHA: number;       // LST when body rises (RA - SDA)
  setHA: number;        // LST when body sets (RA + SDA)
  culminateRA: number;  // LST when body culminates (= RA)
  antiCulmRA: number;   // LST when body anti-culminates (= RA + 180)
}

/**
 * Returns the LST (in degrees 0-360) at which a body with given RA/Dec
 * contacts each of the four angles at a given geographic latitude.
 * Returns null if body is circumpolar (never rises/sets) at this latitude.
 */
export function getAngleContacts(ra: number, dec: number, lat: number): AngleContacts | null {
  const cosH = -Math.tan(lat * DEG) * Math.tan(dec * DEG);
  if (Math.abs(cosH) > 1) return null; // circumpolar guard
  const sdaDeg = Math.acos(cosH) / DEG;
  return {
    riseHA: ((ra - sdaDeg) % 360 + 360) % 360,
    setHA: ((ra + sdaDeg) % 360 + 360) % 360,
    culminateRA: ra,
    antiCulmRA: (ra + 180) % 360,
  };
}

/**
 * Check if two LST values (in degrees) are within orb.
 * Handles wrap-around at 360/0 boundary.
 */
export function orbWithinLimit(
  lst1: number,
  lst2: number,
  orbDeg: number
): { within: boolean; orb: number } {
  let d = Math.abs(lst1 - lst2) % 360;
  if (d > 180) d = 360 - d;
  return { within: d <= orbDeg, orb: d };
}

/**
 * Bisect between latLow and latHigh to find exact paran latitude.
 * timeDiffFn(lat) returns signed time difference; we seek zero crossing.
 * 5 iterations = ~0.016 degree precision from 0.5 degree bracket.
 */
export function bisectParanLatitude(
  timeDiffFn: (lat: number) => number | null,
  latLow: number,
  latHigh: number,
  iterations: number = 5
): number | null {
  let low = latLow;
  let high = latHigh;
  const diffLow = timeDiffFn(low);
  if (diffLow === null) return null;
  for (let i = 0; i < iterations; i++) {
    const mid = (low + high) / 2;
    const diffMid = timeDiffFn(mid);
    if (diffMid === null) {
      high = mid; // circumpolar hit — narrow toward equator
      continue;
    }
    if (diffMid * diffLow < 0) {
      high = mid;
    } else {
      low = mid;
    }
  }
  return (low + high) / 2;
}
