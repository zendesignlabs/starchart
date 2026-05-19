import { describe, it, expect } from "vitest";
import { haversineKm, pointToSegmentKm, pointToLineKm, findNearbyLines } from "@/lib/geo";

describe("haversineKm", () => {
  it("returns 0 for the same point", () => {
    expect(haversineKm(40.7128, -74.006, 40.7128, -74.006)).toBe(0);
  });

  it("computes NYC to London within 1% of known ~5570 km", () => {
    const d = haversineKm(40.7128, -74.006, 51.5074, -0.1278);
    expect(d).toBeGreaterThan(5500);
    expect(d).toBeLessThan(5600);
  });

  it("1 degree latitude at equator ≈ 111 km", () => {
    const d = haversineKm(0, 0, 1, 0);
    expect(d).toBeGreaterThan(110);
    expect(d).toBeLessThan(112);
  });

  it("1 degree longitude at equator ≈ 111 km", () => {
    const d = haversineKm(0, 0, 0, 1);
    expect(d).toBeGreaterThan(110);
    expect(d).toBeLessThan(112);
  });

  it("1 degree longitude at 60°N ≈ 55.5 km (half of equatorial)", () => {
    const d = haversineKm(60, 0, 60, 1);
    expect(d).toBeGreaterThan(54);
    expect(d).toBeLessThan(57);
  });

  it("3 degrees longitude at 60°N ≈ 167 km, NOT 330 km", () => {
    const d = haversineKm(60, 0, 60, 3);
    expect(d).toBeGreaterThan(160);
    expect(d).toBeLessThan(175);
  });

  it("is symmetric: d(A,B) === d(B,A)", () => {
    const d1 = haversineKm(34.05, -118.25, 48.85, 2.35);
    const d2 = haversineKm(48.85, 2.35, 34.05, -118.25);
    expect(d1).toBeCloseTo(d2, 6);
  });

  it("antipodal points ≈ half Earth circumference (~20015 km)", () => {
    const d = haversineKm(0, 0, 0, 180);
    expect(d).toBeGreaterThan(20000);
    expect(d).toBeLessThan(20050);
  });
});

describe("pointToSegmentKm", () => {
  it("returns 0 when point is at segment endpoint A", () => {
    expect(pointToSegmentKm(35, 135, 35, 135, 36, 136)).toBe(0);
  });

  it("returns 0 when point is at segment endpoint B", () => {
    expect(pointToSegmentKm(36, 136, 35, 135, 36, 136)).toBe(0);
  });

  it("returns distance to endpoint for degenerate segment (A === B)", () => {
    const d = pointToSegmentKm(35, 135, 36, 136, 36, 136);
    expect(d).toBeCloseTo(haversineKm(35, 135, 36, 136), 2);
  });

  it("point directly beside a N-S segment: closer than to either endpoint", () => {
    // Vertical segment from (30, 135) to (40, 135)
    // Point at (35, 136) — directly east of the midpoint
    const dSeg = pointToSegmentKm(35, 136, 30, 135, 40, 135);
    const dEndA = haversineKm(35, 136, 30, 135);
    const dEndB = haversineKm(35, 136, 40, 135);
    expect(dSeg).toBeLessThan(dEndA);
    expect(dSeg).toBeLessThan(dEndB);
    // Should be roughly 1° lng at 35°N ≈ 91 km
    expect(dSeg).toBeGreaterThan(85);
    expect(dSeg).toBeLessThan(95);
  });

  it("point past endpoint A projects onto A, not the extended line", () => {
    // Segment from (35, 135) to (36, 135). Point at (34, 135) — south of A.
    const d = pointToSegmentKm(34, 135, 35, 135, 36, 135);
    // Should equal distance to endpoint A, not to the extended line
    expect(d).toBeCloseTo(haversineKm(34, 135, 35, 135), 1);
  });

  it("point past endpoint B projects onto B, not the extended line", () => {
    const d = pointToSegmentKm(37, 135, 35, 135, 36, 135);
    expect(d).toBeCloseTo(haversineKm(37, 135, 36, 135), 1);
  });

  it("diagonal segment — perpendicular projection is closer than endpoints", () => {
    // Segment from (0, 0) to (10, 10). Point at (5, 6) — slightly NW of midpoint.
    const dSeg = pointToSegmentKm(5, 6, 0, 0, 10, 10);
    const dMidpoint = haversineKm(5, 6, 5, 5);
    // Closest point should be near the midpoint, distance ≈ 1° ≈ 111 km
    expect(dSeg).toBeLessThan(dMidpoint + 20);
    expect(dSeg).toBeGreaterThan(0);
  });
});

describe("pointToLineKm", () => {
  it("returns Infinity for empty coordinates", () => {
    expect(pointToLineKm({ lat: 0, lng: 0 }, [])).toBe(Infinity);
  });

  it("returns point-to-point distance for single coordinate", () => {
    const d = pointToLineKm({ lat: 35, lng: 135 }, [[136, 36]]);
    expect(d).toBeCloseTo(haversineKm(35, 135, 36, 136), 2);
  });

  it("returns 0 when point is on the line", () => {
    const d = pointToLineKm({ lat: 35, lng: 135 }, [[135, 30], [135, 40]]);
    expect(d).toBeCloseTo(0, 1);
  });

  it("finds the closest segment across a multi-segment polyline", () => {
    // Point near the 3rd segment
    const coords: [number, number][] = [
      [130, 30], [130, 35], // segment 1: far west
      [135, 35], [135, 40], // segment 2-3: closer
      [140, 40],            // segment 4: far east
    ];
    const point = { lat: 37, lng: 135.5 };
    const d = pointToLineKm(point, coords);
    // Should be close to the segment (135,35)→(135,40), roughly 0.5° ≈ 41 km
    expect(d).toBeLessThan(60);
  });

  it("is closer than any individual point (segment interpolation)", () => {
    // This is the key test: the closest point on the line is BETWEEN two
    // coordinate samples, so point-to-segment should be shorter than
    // the distance to either sample point.
    const coords: [number, number][] = [[135, 30], [135, 40]]; // N-S line at lng=135
    const point = { lat: 35, lng: 136 }; // directly east of the midpoint

    const dLine = pointToLineKm(point, coords);
    const dSample0 = haversineKm(35, 136, 30, 135);
    const dSample1 = haversineKm(35, 136, 40, 135);

    expect(dLine).toBeLessThan(dSample0);
    expect(dLine).toBeLessThan(dSample1);
  });
});

describe("findNearbyLines", () => {
  const makeLine = (coords: [number, number][]) => ({
    planet: "sun",
    lineType: "AC",
    coordinates: coords,
  });

  it("finds a line passing directly through the point", () => {
    const point = { lat: 33.75, lng: -84.39 }; // Atlanta
    const line = makeLine([[-84.39, 33.0], [-84.39, 34.0], [-84.39, 35.0]]);
    const result = findNearbyLines(point, [line], 220);
    expect(result).toHaveLength(1);
  });

  it("finds a line passing within the orb", () => {
    const point = { lat: 33.75, lng: -84.39 }; // Atlanta
    // Line ~100km to the east
    const line = makeLine([[-83.39, 33.0], [-83.39, 34.0], [-83.39, 35.0]]);
    const result = findNearbyLines(point, [line], 220);
    expect(result).toHaveLength(1);
  });

  it("excludes a line far outside the orb", () => {
    const point = { lat: 33.75, lng: -84.39 }; // Atlanta
    // Line in Europe
    const line = makeLine([[2.35, 48.0], [2.35, 49.0], [2.35, 50.0]]);
    const result = findNearbyLines(point, [line], 220);
    expect(result).toHaveLength(0);
  });

  it("correctly handles high-latitude proximity", () => {
    // Reykjavik at ~64°N. A line 4° longitude away at this latitude is
    // only ~195 km — within 220 km orb.
    const reykjavik = { lat: 64.13, lng: -21.9 };
    const line = makeLine([[-17.9, 63.0], [-17.9, 64.0], [-17.9, 65.0]]);
    const result = findNearbyLines(reykjavik, [line], 220);
    expect(result).toHaveLength(1);
  });

  it("finds line via segment interpolation even when all sample points are outside orb", () => {
    // This is the Kyoto/Venus MC scenario: a line's closest approach is
    // between two coordinate samples. Both samples are >220 km away, but
    // the line segment between them passes within the orb.
    //
    // Set up: N-S line at lng=137.5 with widely-spaced coordinates at
    // lat 30 and lat 40. Kyoto at (35, 135.8) — ~150 km from the line
    // at lat 35, but the nearest coordinate samples at lat 30 and 40
    // are much further away.
    const kyoto = { lat: 35.0, lng: 135.8 };
    const line = makeLine([[137.5, 30.0], [137.5, 40.0]]);

    // Verify: both sample points are outside the orb
    const dSample0 = haversineKm(35.0, 135.8, 30.0, 137.5);
    const dSample1 = haversineKm(35.0, 135.8, 40.0, 137.5);
    expect(dSample0).toBeGreaterThan(220);
    expect(dSample1).toBeGreaterThan(220);

    // But the continuous line at lat 35 is ~150 km away
    const dLine = pointToLineKm(kyoto, line.coordinates);
    expect(dLine).toBeLessThan(220);

    // findNearbyLines should find it via segment interpolation
    const result = findNearbyLines(kyoto, [line], 220);
    expect(result).toHaveLength(1);
  });

  it("uses default 220 km orb matching PostGIS", () => {
    const point = { lat: 35.0, lng: 135.0 };
    // Line ~200 km east (within 220 km default)
    const line = makeLine([[137.2, 34.0], [137.2, 36.0]]);
    const d = pointToLineKm(point, line.coordinates);
    expect(d).toBeLessThan(220);

    const result = findNearbyLines(point, [line]);
    expect(result).toHaveLength(1);
  });

  it("returns multiple matching lines", () => {
    const point = { lat: 33.75, lng: -84.39 };
    const line1 = makeLine([[-84.0, 33.0], [-84.0, 34.0]]);
    const line2 = makeLine([[-85.0, 33.0], [-85.0, 34.0]]);
    const line3 = makeLine([[10.0, 50.0], [10.0, 51.0]]); // far away
    const result = findNearbyLines(point, [line1, line2, line3], 220);
    expect(result).toHaveLength(2);
  });

  it("handles empty lines array", () => {
    const result = findNearbyLines({ lat: 0, lng: 0 }, [], 220);
    expect(result).toHaveLength(0);
  });

  it("handles line with empty coordinates", () => {
    const line = makeLine([]);
    const result = findNearbyLines({ lat: 0, lng: 0 }, [line], 220);
    expect(result).toHaveLength(0);
  });

  it("handles line with single coordinate", () => {
    const line = makeLine([[-84.39, 33.75]]);
    // Point is AT the coordinate
    const result = findNearbyLines({ lat: 33.75, lng: -84.39 }, [line], 220);
    expect(result).toHaveLength(1);
  });
});
