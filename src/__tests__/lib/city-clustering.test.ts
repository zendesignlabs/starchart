import { describe, it, expect } from "vitest";
import { deduplicateCities, clusterCities, haversineKm, CityResult } from "@/lib/city-clustering";

// Helper to build a minimal CityResult
function makeCity(overrides: Partial<CityResult> & { id: string; lat: number; lng: number; population: number }): CityResult {
  return {
    name: overrides.id,
    country: "TestCountry",
    adminRegion: null,
    isSpiritualSite: false,
    spiritualTier: null,
    spiritualNotes: null,
    distanceMeters: 0,
    ...overrides,
  };
}

describe("deduplicateCities (CITY-04)", () => {
  it("removes suburb within 80km when metro population is 5x greater", () => {
    // London (52°N, 0°E) and a suburb ~40km away (51.6°N, 0°E)
    const metro = makeCity({ id: "metro", lat: 52.0, lng: 0.0, population: 1_000_000 });
    const suburb = makeCity({ id: "suburb", lat: 51.64, lng: 0.0, population: 150_000 }); // ~40km away, ratio 6.7x
    const result = deduplicateCities([metro, suburb]);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("metro");
  });

  it("keeps suburb when population ratio is less than 5x", () => {
    const city1 = makeCity({ id: "city1", lat: 52.0, lng: 0.0, population: 1_000_000 });
    const city2 = makeCity({ id: "city2", lat: 51.64, lng: 0.0, population: 400_000 }); // ~40km away, ratio 2.5x
    const result = deduplicateCities([city1, city2]);
    expect(result).toHaveLength(2);
  });

  it("keeps both cities when they are more than 80km apart", () => {
    const city1 = makeCity({ id: "city1", lat: 52.0, lng: 0.0, population: 1_000_000 });
    const city2 = makeCity({ id: "city2", lat: 51.0, lng: 2.0, population: 100_000 }); // ~170km away
    const result = deduplicateCities([city1, city2]);
    expect(result).toHaveLength(2);
  });
});

describe("clusterCities (CITY-05)", () => {
  it("groups cities within 300km under a regional label", () => {
    // Three cities within 300km of each other (roughly within France)
    const paris = makeCity({ id: "paris", name: "Paris", lat: 48.85, lng: 2.35, population: 2_161_000 });
    const lyon = makeCity({ id: "lyon", name: "Lyon", lat: 45.75, lng: 4.85, population: 513_000 }); // ~390km from Paris? Let's use closer ones
    const orleans = makeCity({ id: "orleans", name: "Orleans", lat: 47.90, lng: 1.91, population: 114_000 }); // ~120km from Paris
    const tours = makeCity({ id: "tours", name: "Tours", lat: 47.39, lng: 0.69, population: 136_000 }); // ~233km from Paris

    const clusters = clusterCities([paris, orleans, tours], 300);
    expect(clusters).toHaveLength(1);
    expect(clusters[0].cities).toHaveLength(3);
  });

  it("does not merge cities more than 300km apart", () => {
    // Paris and Marseille are ~660km apart
    const paris = makeCity({ id: "paris", name: "Paris", lat: 48.85, lng: 2.35, population: 2_161_000 });
    const marseille = makeCity({ id: "marseille", name: "Marseille", lat: 43.30, lng: 5.37, population: 861_000 });
    const clusters = clusterCities([paris, marseille], 300);
    expect(clusters).toHaveLength(2);
  });

  it("spiritual site appears first within its cluster (CITY-06)", () => {
    const bigCity = makeCity({ id: "bigcity", name: "BigCity", lat: 52.0, lng: 0.0, population: 1_000_000 });
    const spiritual = makeCity({
      id: "spiritual",
      name: "HolyPlace",
      lat: 52.5,
      lng: 0.5,
      population: 50_000,
      isSpiritualSite: true,
    }); // ~66km from bigCity, small population
    const clusters = clusterCities([bigCity, spiritual], 300);
    expect(clusters).toHaveLength(1);
    expect(clusters[0].cities[0].isSpiritualSite).toBe(true);
  });
});
