export { haversineKm } from './geo'
import { haversineKm } from './geo'

export interface CityResult {
  id: string
  name: string
  country: string
  adminRegion: string | null
  lat: number
  lng: number
  population: number
  isSpiritualSite: boolean
  spiritualTier: number | null
  spiritualNotes: string | null
  distanceMeters: number
}

export interface CityCluster {
  label: string
  cities: CityResult[]
}

export function deduplicateCities(cities: CityResult[]): CityResult[] {
  const removed = new Set<string>()
  for (let i = 0; i < cities.length; i++) {
    if (removed.has(cities[i].id)) continue
    for (let j = i + 1; j < cities.length; j++) {
      if (removed.has(cities[j].id)) continue
      const dist = haversineKm(cities[i].lat, cities[i].lng, cities[j].lat, cities[j].lng)
      if (dist <= 80) {
        const bigger = cities[i].population >= cities[j].population ? cities[i] : cities[j]
        const smaller = bigger === cities[i] ? cities[j] : cities[i]
        if (bigger.population >= smaller.population * 5) {
          removed.add(smaller.id)
        }
      }
    }
  }
  return cities.filter(c => !removed.has(c.id))
}

export function clusterCities(cities: CityResult[], radiusKm = 300): CityCluster[] {
  const assigned = new Set<string>()
  const clusters: CityCluster[] = []

  // Sort: spiritual first, then by population desc
  const sorted = [...cities].sort((a, b) => {
    if (a.isSpiritualSite && !b.isSpiritualSite) return -1
    if (!a.isSpiritualSite && b.isSpiritualSite) return 1
    return b.population - a.population
  })

  for (const seed of sorted) {
    if (assigned.has(seed.id)) continue
    const cluster: CityResult[] = [seed]
    assigned.add(seed.id)
    for (const city of sorted) {
      if (assigned.has(city.id)) continue
      if (haversineKm(seed.lat, seed.lng, city.lat, city.lng) <= radiusKm) {
        cluster.push(city)
        assigned.add(city.id)
      }
    }
    // Cluster label = largest city by population in cluster
    const largestCity = [...cluster].sort((a, b) => b.population - a.population)[0]
    clusters.push({ label: largestCity.name, cities: cluster })
  }
  return clusters
}
