import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// API-02 — RED test contract for /api/now/aspects-at-moment.
//
// Production path under test (does NOT exist yet — Wave 0 RED):
//   - @/app/api/now/aspects-at-moment/route.ts (GET handler)
//
// Wire contract (driven by ActiveAspectsCard — see
// src/components/now/ActiveAspectsCard.tsx, URL shape:
//   /api/now/aspects-at-moment?cursor=<utc>&orb=<n>&minors=<true|false>):
//   - 401 when unauthenticated
//   - 400 when ?cursor= is missing
//   - Parses ?orb=2.5&minors=true → upstream body { orb: 2.5, includeMinors: true }
//   - Forwards request.signal to upstream fetch
//   - On AbortError: 499; on other network failure: 502

vi.mock("@/lib/auth/server", () => ({
  auth: { getSession: vi.fn() },
}));

const fetchMock = vi.fn();
global.fetch = fetchMock as unknown as typeof fetch;

import { auth } from "@/lib/auth/server";

const mockSession = { user: { id: "user-1" } };

describe("GET /api/now/aspects-at-moment (API-02)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    process.env.EPHEMERIS_SERVICE_URL = "http://localhost:3001";
    process.env.EPHEMERIS_API_KEY = "test-key";
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ aspects: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
  });

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as never);
    const { GET } = await import("@/app/api/now/aspects-at-moment/route");
    const res = await GET(
      new NextRequest(
        "http://localhost:3000/api/now/aspects-at-moment?cursor=2026-04-27T00:00:00Z&orb=6&minors=false",
      ),
    );
    expect(res.status).toBe(401);
  });

  it("returns 400 when ?cursor= is missing", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    const { GET } = await import("@/app/api/now/aspects-at-moment/route");
    const res = await GET(
      new NextRequest("http://localhost:3000/api/now/aspects-at-moment?orb=6"),
    );
    expect(res.status).toBe(400);
  });

  it("parses ?orb=2.5&minors=true → upstream body { orb: 2.5, includeMinors: true }", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    const req = new NextRequest(
      "http://localhost:3000/api/now/aspects-at-moment?cursor=2026-04-27T00:00:00Z&orb=2.5&minors=true",
    );
    const { GET } = await import("@/app/api/now/aspects-at-moment/route");
    await GET(req);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0];
    expect((init as RequestInit).method).toBe("POST");
    const body = JSON.parse(((init as RequestInit).body as string) ?? "{}");
    expect(body.momentUTC).toBe("2026-04-27T00:00:00Z");
    expect(body.orb).toBe(2.5);
    expect(body.includeMinors).toBe(true);
  });

  it("forwards request.signal to upstream fetch (API-06)", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    const req = new NextRequest(
      "http://localhost:3000/api/now/aspects-at-moment?cursor=2026-04-27T00:00:00Z&orb=6&minors=false",
    );
    const { GET } = await import("@/app/api/now/aspects-at-moment/route");
    await GET(req);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/aspects-at-moment"),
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
    const { GET } = await import("@/app/api/now/aspects-at-moment/route");
    const res = await GET(
      new NextRequest(
        "http://localhost:3000/api/now/aspects-at-moment?cursor=2026-04-27T00:00:00Z",
      ),
    );
    expect(res.status).toBe(499);
  });

  it("returns 502 on non-AbortError network failure", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    fetchMock.mockRejectedValueOnce(new Error("ECONNREFUSED"));
    const { GET } = await import("@/app/api/now/aspects-at-moment/route");
    const res = await GET(
      new NextRequest(
        "http://localhost:3000/api/now/aspects-at-moment?cursor=2026-04-27T00:00:00Z",
      ),
    );
    expect(res.status).toBe(502);
  });
});
