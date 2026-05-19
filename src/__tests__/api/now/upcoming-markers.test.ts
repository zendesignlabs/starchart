import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// API-05 — RED test contract for /api/now/upcoming-markers.
//
// Production path under test (does NOT exist yet — Wave 0 RED):
//   - @/app/api/now/upcoming-markers/route.ts (GET handler)
//
// Wire contract (driven by UpcomingMarkersCard fetch — see
// src/components/now/UpcomingMarkersCard.tsx line ~188):
//   GET /api/now/upcoming-markers?cursor=<utc>&horizonDays=<n>&types=<csv>
//   - 401 when unauthenticated
//   - 400 when ?cursor= is missing
//   - Parses ?cursor=...&horizonDays=14 → upstream body
//       { fromUTC: cursor, windowDays: 14 }
//   - Defaults windowDays to 30 when ?horizonDays= absent
//     (per RESEARCH §"Open Question 5")
//   - Forwards request.signal (API-06)
//   - On AbortError: 499; on other network failure: 502

vi.mock("@/lib/auth/server", () => ({
  auth: { getSession: vi.fn() },
}));

const fetchMock = vi.fn();
global.fetch = fetchMock as unknown as typeof fetch;

import { auth } from "@/lib/auth/server";

const mockSession = { user: { id: "user-1" } };

describe("GET /api/now/upcoming-markers (API-05)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    process.env.EPHEMERIS_SERVICE_URL = "http://localhost:3001";
    process.env.EPHEMERIS_API_KEY = "test-key";
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ markers: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
  });

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as never);
    const { GET } = await import("@/app/api/now/upcoming-markers/route");
    const res = await GET(
      new NextRequest(
        "http://localhost:3000/api/now/upcoming-markers?cursor=2026-04-27T00:00:00Z&horizonDays=30",
      ),
    );
    expect(res.status).toBe(401);
  });

  it("returns 400 when ?cursor= is missing", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    const { GET } = await import("@/app/api/now/upcoming-markers/route");
    const res = await GET(
      new NextRequest("http://localhost:3000/api/now/upcoming-markers?horizonDays=30"),
    );
    expect(res.status).toBe(400);
  });

  it("parses ?cursor=...&horizonDays=14 → upstream body { fromUTC, windowDays: 14 }", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    const cursor = "2026-04-27T00:00:00Z";
    const req = new NextRequest(
      `http://localhost:3000/api/now/upcoming-markers?cursor=${encodeURIComponent(cursor)}&horizonDays=14`,
    );
    const { GET } = await import("@/app/api/now/upcoming-markers/route");
    await GET(req);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/upcoming-markers$/);
    expect((init as RequestInit).method).toBe("POST");
    const body = JSON.parse(((init as RequestInit).body as string) ?? "{}");
    expect(body.fromUTC).toBe(cursor);
    expect(body.windowDays).toBe(14);
  });

  it("defaults windowDays to 30 when ?horizonDays= is absent", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    const cursor = "2026-04-27T00:00:00Z";
    const req = new NextRequest(
      `http://localhost:3000/api/now/upcoming-markers?cursor=${encodeURIComponent(cursor)}`,
    );
    const { GET } = await import("@/app/api/now/upcoming-markers/route");
    await GET(req);
    const [, init] = fetchMock.mock.calls[0];
    const body = JSON.parse(((init as RequestInit).body as string) ?? "{}");
    expect(body.windowDays).toBe(30);
  });

  it("forwards request.signal to upstream fetch (API-06)", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    const req = new NextRequest(
      "http://localhost:3000/api/now/upcoming-markers?cursor=2026-04-27T00:00:00Z&horizonDays=30",
    );
    const { GET } = await import("@/app/api/now/upcoming-markers/route");
    await GET(req);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/upcoming-markers"),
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
    const { GET } = await import("@/app/api/now/upcoming-markers/route");
    const res = await GET(
      new NextRequest(
        "http://localhost:3000/api/now/upcoming-markers?cursor=2026-04-27T00:00:00Z",
      ),
    );
    expect(res.status).toBe(499);
  });

  it("returns 502 on non-AbortError network failure", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    fetchMock.mockRejectedValueOnce(new Error("ECONNREFUSED"));
    const { GET } = await import("@/app/api/now/upcoming-markers/route");
    const res = await GET(
      new NextRequest(
        "http://localhost:3000/api/now/upcoming-markers?cursor=2026-04-27T00:00:00Z",
      ),
    );
    expect(res.status).toBe(502);
  });
});
