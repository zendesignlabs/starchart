import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock global fetch
const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

describe("geocode()", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns null for empty string", async () => {
    const { geocode } = await import("@/lib/geocode");
    const result = await geocode("");
    expect(result).toBeNull();
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("returns null for whitespace-only string", async () => {
    const { geocode } = await import("@/lib/geocode");
    const result = await geocode("   ");
    expect(result).toBeNull();
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("returns { lat, lng } from Nominatim response", async () => {
    mockFetch.mockResolvedValue({
      json: async () => [{ lat: "51.5074", lon: "-0.1278" }],
    });
    const { geocode } = await import("@/lib/geocode");
    const result = await geocode("London, UK");
    expect(result).toEqual({ lat: 51.5074, lng: -0.1278 });
  });

  it("calls Nominatim with correct URL and User-Agent header", async () => {
    mockFetch.mockResolvedValue({
      json: async () => [{ lat: "48.8566", lon: "2.3522" }],
    });
    const { geocode } = await import("@/lib/geocode");
    await geocode("Paris, France");
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining("nominatim.openstreetmap.org"),
      expect.objectContaining({
        headers: expect.objectContaining({
          "User-Agent": expect.stringContaining("Starchart"),
        }),
      })
    );
    // Verify query is URL-encoded
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining(encodeURIComponent("Paris, France")),
      expect.any(Object)
    );
  });

  it("returns null when Nominatim returns empty array", async () => {
    mockFetch.mockResolvedValue({
      json: async () => [],
    });
    const { geocode } = await import("@/lib/geocode");
    const result = await geocode("ZZZUnknownPlace999");
    expect(result).toBeNull();
  });

  it("returns null when Nominatim returns non-array", async () => {
    mockFetch.mockResolvedValue({
      json: async () => ({ error: "Unable to geocode" }),
    });
    const { geocode } = await import("@/lib/geocode");
    const result = await geocode("SomeBadInput");
    expect(result).toBeNull();
  });

  it("parses lat and lng as numbers, not strings", async () => {
    mockFetch.mockResolvedValue({
      json: async () => [{ lat: "40.7128", lon: "-74.0060" }],
    });
    const { geocode } = await import("@/lib/geocode");
    const result = await geocode("New York, NY");
    expect(typeof result?.lat).toBe("number");
    expect(typeof result?.lng).toBe("number");
  });
});
