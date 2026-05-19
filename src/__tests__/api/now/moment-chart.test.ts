import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// API-01 — RED test contract for /api/now/moment-chart.
//
// Production path under test (does NOT exist yet — Wave 0 RED):
//   - @/app/api/now/moment-chart/route.ts (GET handler)
//
// Wire contract (driven by the SkyNowCard fetch shape — see
// src/components/now/SkyNowCard.tsx line ~104):
//   GET /api/now/moment-chart?cursor=<URI-encoded UTC ISO>
//   - 401 when unauthenticated
//   - 400 when ?cursor= is missing
//   - Translates GET → POST upstream, body { momentUTC: cursor, lat, lng }
//   - Forwards request.signal to upstream fetch (API-06)
//   - Forwards x-api-key header from process.env.EPHEMERIS_API_KEY
//   - On AbortError: 499 (NOT 502)
//   - On non-AbortError network failure: 502

vi.mock("@/lib/auth/server", () => ({
  auth: { getSession: vi.fn() },
}));

const fetchMock = vi.fn();
global.fetch = fetchMock as unknown as typeof fetch;

import { auth } from "@/lib/auth/server";

const mockSession = { user: { id: "user-1" } };

describe("GET /api/now/moment-chart (API-01)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    process.env.EPHEMERIS_SERVICE_URL = "http://localhost:3001";
    process.env.EPHEMERIS_API_KEY = "test-key";
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ positions: [], houses: [], calculatedAt: "2026-04-27T00:00:00Z" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
  });

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as never);
    const { GET } = await import("@/app/api/now/moment-chart/route");
    const res = await GET(
      new NextRequest("http://localhost:3000/api/now/moment-chart?cursor=2026-04-27T00:00:00Z"),
    );
    expect(res.status).toBe(401);
  });

  it("returns 400 when ?cursor= is missing", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    const { GET } = await import("@/app/api/now/moment-chart/route");
    const res = await GET(new NextRequest("http://localhost:3000/api/now/moment-chart"));
    expect(res.status).toBe(400);
  });

  it("forwards request.signal to upstream fetch (API-06)", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    const req = new NextRequest(
      "http://localhost:3000/api/now/moment-chart?cursor=2026-04-27T00:00:00Z",
    );
    const { GET } = await import("@/app/api/now/moment-chart/route");
    await GET(req);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/moment-chart"),
      expect.objectContaining({
        signal: req.signal,
        method: "POST",
        headers: expect.objectContaining({ "x-api-key": "test-key" }),
      }),
    );
  });

  it("translates GET → POST with body.momentUTC === cursor query", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    const cursor = "2026-04-27T12:34:56Z";
    const req = new NextRequest(
      `http://localhost:3000/api/now/moment-chart?cursor=${encodeURIComponent(cursor)}`,
    );
    const { GET } = await import("@/app/api/now/moment-chart/route");
    await GET(req);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/moment-chart$/);
    expect((init as RequestInit).method).toBe("POST");
    const body = JSON.parse(((init as RequestInit).body as string) ?? "{}");
    expect(body.momentUTC).toBe(cursor);
  });

  it("forwards x-api-key header from process.env.EPHEMERIS_API_KEY", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    const { GET } = await import("@/app/api/now/moment-chart/route");
    await GET(
      new NextRequest("http://localhost:3000/api/now/moment-chart?cursor=2026-04-27T00:00:00Z"),
    );
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    const headers = init.headers as Record<string, string>;
    expect(headers["x-api-key"]).toBe("test-key");
  });

  it("returns 499 (not 502) when upstream throws AbortError", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    const abortErr = new Error("aborted");
    abortErr.name = "AbortError";
    fetchMock.mockRejectedValueOnce(abortErr);
    const { GET } = await import("@/app/api/now/moment-chart/route");
    const res = await GET(
      new NextRequest("http://localhost:3000/api/now/moment-chart?cursor=2026-04-27T00:00:00Z"),
    );
    expect(res.status).toBe(499);
  });

  it("returns 502 on non-AbortError network failure", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    fetchMock.mockRejectedValueOnce(new Error("ECONNREFUSED"));
    const { GET } = await import("@/app/api/now/moment-chart/route");
    const res = await GET(
      new NextRequest("http://localhost:3000/api/now/moment-chart?cursor=2026-04-27T00:00:00Z"),
    );
    expect(res.status).toBe(502);
  });
});
