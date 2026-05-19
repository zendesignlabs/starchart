/**
 * Haversine great-circle distance between two points in kilometres.
 */
export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

/**
 * Shortest distance in km from a point P to a line segment A→B.
 * Uses a local flat-Earth projection to find the closest point on the
 * segment, then haversine for the actual distance.
 */
export function pointToSegmentKm(
  pLat: number, pLng: number,
  aLat: number, aLng: number,
  bLat: number, bLng: number
): number {
  // Degenerate segment (single point)
  const dLatAB = bLat - aLat
  const dLngAB = bLng - aLng
  if (dLatAB === 0 && dLngAB === 0) return haversineKm(pLat, pLng, aLat, aLng)

  // Project onto a local flat coordinate system centred at the midpoint
  // latitude. cos(lat) scales longitude degrees to roughly equal-length units.
  const midLat = (aLat + bLat) / 2
  const cosLat = Math.cos(midLat * Math.PI / 180)
  const ax = aLng * cosLat, ay = aLat
  const bx = bLng * cosLat, by = bLat
  const px = pLng * cosLat, py = pLat

  const dx = bx - ax, dy = by - ay
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))

  const closestLat = aLat + t * dLatAB
  const closestLng = aLng + t * dLngAB

  return haversineKm(pLat, pLng, closestLat, closestLng)
}

/**
 * Shortest distance in km from a point to a polyline (series of segments).
 * Coordinates are [lng, lat] (GeoJSON convention).
 */
export function pointToLineKm(
  point: { lat: number; lng: number },
  coordinates: [number, number][]
): number {
  if (coordinates.length === 0) return Infinity
  if (coordinates.length === 1) {
    return haversineKm(point.lat, point.lng, coordinates[0][1], coordinates[0][0])
  }

  let minDist = Infinity
  for (let i = 0; i < coordinates.length - 1; i++) {
    const d = pointToSegmentKm(
      point.lat, point.lng,
      coordinates[i][1], coordinates[i][0],
      coordinates[i + 1][1], coordinates[i + 1][0]
    )
    if (d < minDist) minDist = d
    if (d === 0) return 0
  }
  return minDist
}

/**
 * Find lines whose continuous path passes within `orbKm` of a point.
 * Uses point-to-segment distance (not point-to-sample), matching the
 * behaviour of PostGIS ST_DWithin on the full line geometry.
 * Coordinates are [lng, lat] (GeoJSON convention).
 */
export function findNearbyLines<T extends { coordinates: [number, number][] }>(
  point: { lat: number; lng: number },
  lines: T[],
  orbKm: number = 220
): T[] {
  return lines.filter(line => pointToLineKm(point, line.coordinates) <= orbKm)
}
