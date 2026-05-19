import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// API-04 — RED test contract for /api/now/lunation.
//
// Production path under test (does NOT exist yet — Wave 0 RED):
//   - @/app/api/now/lunation/route.ts (GET handler)
//
// Wire contract (driven by LunationCycleCard fetch — see
// src/components/now/LunationCycleCard.tsx line ~117):
//   GET /api/now/lunation?cursor=<URI-encoded UTC ISO>
//   - 401 when unauthenticated
//   - 400 when ?cursor= is missing
//   - Translates GET → POST upstream, body { momentUTC: cursor }
//   - Forwards request.signal (API-06)
//   - On AbortError: 499; on other network failure: 502

vi.mock("@/lib/auth/server", () => ({
  auth: { getSession: vi.fn() },
}));

const fetchMock = vi.fn();
global.fetch = fetchMock as unknown as typeof fetch;

import { auth } from "@/lib/auth/server";

const mockSession = { user: { id: "user-1" } };

describe("GET /api/now/lunation (API-04)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    process.env.EPHEMERIS_SERVICE_URL = "http://localhost:3001";
    process.env.EPHEMERIS_API_KEY = "test-key";
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          previousNewMoon: { utc: "2026-04-15T00:00:00Z" },
          nextFullMoon: { utc: "2026-04-30T00:00:00Z" },
          nextNewMoon: { utc: "2026-05-15T00:00:00Z" },
          currentPhase: "Waxing Gibbous",
          calculatedAt: "2026-04-27T00:00:00Z",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
  });

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as never);
    const { GET } = await import("@/app/api/now/lunation/route");
    const res = await GET(
      new NextRequest("http://localhost:3000/api/now/lunation?cursor=2026-04-27T00:00:00Z"),
    );
    expect(res.status).toBe(401);
  });

  it("returns 400 when ?cursor= is missing", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    const { GET } = await import("@/app/api/now/lunation/route");
    const res = await GET(new NextRequest("http://localhost:3000/api/now/lunation"));
    expect(res.status).toBe(400);
  });

  it("translates GET → POST with body.momentUTC === cursor query", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    const cursor = "2026-04-27T12:34:56Z";
    const req = new NextRequest(
      `http://localhost:3000/api/now/lunation?cursor=${encodeURIComponent(cursor)}`,
    );
    const { GET } = await import("@/app/api/now/lunation/route");
    await GET(req);
    // Route fetches /lunation + /moment-chart in parallel (phase classification
    // is derived from sun-moon longitude diff, so moment-chart is required).
    // Assert the lunation call specifically — not total fetch count.
    const lunationCall = fetchMock.mock.calls.find(([url]) =>
      String(url).endsWith("/lunation"),
    );
    expect(lunationCall).toBeDefined();
    const [, init] = lunationCall!;
    expect((init as RequestInit).method).toBe("POST");
    const body = JSON.parse(((init as RequestInit).body as string) ?? "{}");
    expect(body.momentUTC).toBe(cursor);
  });

  it("forwards request.signal to upstream fetch (API-06)", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    const req = new NextRequest(
      "http://localhost:3000/api/now/lunation?cursor=2026-04-27T00:00:00Z",
    );
    const { GET } = await import("@/app/api/now/lunation/route");
    await GET(req);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/lunation"),
      expect.objectContaining({
        signal: req.signal,
        method: "POST",
        headers: expect.objectContaining({ "x-api-key": "test-key" }),
      }),
    );
  });

  it("returns 499 on AbortError", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    const abortErr = new Error("aborted");
    abortErr.name = "AbortError";
    fetchMock.mockRejectedValueOnce(abortErr);
    const { GET } = await import("@/app/api/now/lunation/route");
    const res = await GET(
      new NextRequest("http://localhost:3000/api/now/lunation?cursor=2026-04-27T00:00:00Z"),
    );
    expect(res.status).toBe(499);
  });

  it("returns 502 on non-AbortError network failure", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    fetchMock.mockRejectedValueOnce(new Error("ECONNREFUSED"));
    const { GET } = await import("@/app/api/now/lunation/route");
    const res = await GET(
      new NextRequest("http://localhost:3000/api/now/lunation?cursor=2026-04-27T00:00:00Z"),
    );
    expect(res.status).toBe(502);
  });
});
