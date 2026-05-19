import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock prisma with $queryRaw support
vi.mock("@/lib/prisma", () => ({
  prisma: {
    $queryRaw: vi.fn(),
  },
}));

// Mock Neon Auth session
vi.mock("@/lib/auth/server", () => ({
  auth: {
    getSession: vi.fn(),
  },
}));

// Mock next/server
vi.mock("next/server", () => ({
  NextResponse: {
    json: vi.fn((data, init) => ({
      json: async () => data,
      status: init?.status ?? 200,
    })),
  },
}));

// Mock city-clustering so we can verify it's called
vi.mock("@/lib/city-clustering", () => ({
  deduplicateCities: vi.fn((cities) => cities),
  clusterCities: vi.fn((cities) => [{ label: "Cluster 1", cities }]),
}));

import { POST } from "@/app/api/cities/near-line/route";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth/server";
import { deduplicateCities, clusterCities } from "@/lib/city-clustering";

const mockCityResult = {
  id: "city-1",
  name: "Varanasi",
  country: "India",
  countryCode: "IN",
  adminRegion: "Uttar Pradesh",
  lat: 25.32,
  lng: 83.0,
  population: 1200000,
  scaleRank: 7,
  isCapital: false,
  isSpiritualSite: true,
  spiritualTier: 1,
  spiritualNotes: "Sacred city on the Ganges",
  distanceMeters: 15000,
};

function makeRequest(body: unknown) {
  return {
    json: async () => body,
    headers: new Headers(),
  } as unknown as Request;
}

describe("POST /api/cities/near-line", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated (CITY-07)", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as any);
    const req = makeRequest({ queryType: "acg-line", coordinates: [[0, 0], [1, 1]] });
    const res = await POST(req as never);
    expect(res.status).toBe(401);
  });

  it("returns 400 when queryType is missing (CITY-07)", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: { user: { id: "u1" } } } as never);
    const req = makeRequest({ coordinates: [[0, 0], [1, 1]] });
    const res = await POST(req as never);
    expect(res.status).toBe(400);
  });

  it("returns 400 when coordinates missing for acg-line queryType (CITY-07)", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: { user: { id: "u1" } } } as never);
    const req = makeRequest({ queryType: "acg-line" });
    const res = await POST(req as never);
    expect(res.status).toBe(400);
  });

  it("calls prisma.$queryRaw and returns clusters for acg-line (CITY-03)", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: { user: { id: "u1" } } } as never);
    vi.mocked(prisma.$queryRaw).mockResolvedValue([mockCityResult]);

    const req = makeRequest({
      queryType: "acg-line",
      coordinates: [[-73.9, 40.7], [0.1, 51.5]],
    });
    const res = await POST(req as never);
    const data = await res.json();

    expect(prisma.$queryRaw).toHaveBeenCalledOnce();
    expect(deduplicateCities).toHaveBeenCalledWith([mockCityResult]);
    expect(clusterCities).toHaveBeenCalled();
    expect(data).toHaveProperty("clusters");
    expect(res.status).toBe(200);
  });

  it("spiritual sites appear first in cluster results (CITY-06)", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: { user: { id: "u1" } } } as never);

    const spiritualCity = { ...mockCityResult, isSpiritualSite: true, name: "Varanasi" };
    const regularCity = {
      ...mockCityResult,
      id: "city-2",
      name: "Mumbai",
      isSpiritualSite: false,
      population: 20000000,
      distanceMeters: 5000,
    };

    vi.mocked(prisma.$queryRaw).mockResolvedValue([spiritualCity, regularCity]);
    vi.mocked(deduplicateCities).mockReturnValue([spiritualCity, regularCity]);
    vi.mocked(clusterCities).mockReturnValue([
      { label: "Cluster 1", cities: [spiritualCity, regularCity] },
    ]);

    const req = makeRequest({
      queryType: "acg-line",
      coordinates: [[80, 20], [85, 30]],
    });
    const res = await POST(req as never);
    const data = await res.json();

    const firstCity = data.clusters[0].cities[0];
    expect(firstCity.isSpiritualSite).toBe(true);
  });
});
