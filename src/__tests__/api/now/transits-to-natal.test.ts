import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// API-03 — RED test contract for /api/now/transits-to-natal.
//
// Production path under test (does NOT exist yet — Wave 0 RED):
//   - @/app/api/now/transits-to-natal/route.ts (POST handler)
//
// Wire contract:
//   POST /api/now/transits-to-natal
//   body { personId, momentUTC, orb?, includeMinors? }
//   - 401 when unauthenticated
//   - 404 when person not found
//   - 403 when person.userId !== session.user.id (tenant isolation)
//   - 400 when chartData.positions missing on the person row
//   - Forwards { momentUTC, natalPositions: [{name, longitude}] } to upstream
//     /transits-to-natal POST (chartData.positions unpacked, NOT raw chartData)
//   - Forwards request.signal (API-06)

vi.mock("@/lib/auth/server", () => ({
  auth: { getSession: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    person: { findUnique: vi.fn() },
  },
}));

const fetchMock = vi.fn();
global.fetch = fetchMock as unknown as typeof fetch;

import { auth } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";

const mockSession = { user: { id: "user-1" } };

function postRequest(body: unknown): NextRequest {
  return new NextRequest("http://localhost:3000/api/now/transits-to-natal", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/now/transits-to-natal (API-03)", () => {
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

  it("auth: returns 401 when unauthenticated", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as never);
    const { POST } = await import("@/app/api/now/transits-to-natal/route");
    const res = await POST(
      postRequest({ personId: "p1", momentUTC: "2026-04-27T00:00:00Z" }),
    );
    expect(res.status).toBe(401);
  });

  it("tenant: returns 404 when person not found", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    vi.mocked(prisma.person.findUnique).mockResolvedValue(null);
    const { POST } = await import("@/app/api/now/transits-to-natal/route");
    const res = await POST(
      postRequest({ personId: "missing", momentUTC: "2026-04-27T00:00:00Z" }),
    );
    expect(res.status).toBe(404);
  });

  it("tenant: returns 403 when person.userId !== session.user.id", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    vi.mocked(prisma.person.findUnique).mockResolvedValue({
      id: "p1",
      userId: "user-2", // belongs to another practitioner
      chartData: { positions: [] },
    } as never);
    const { POST } = await import("@/app/api/now/transits-to-natal/route");
    const res = await POST(
      postRequest({ personId: "p1", momentUTC: "2026-04-27T00:00:00Z" }),
    );
    expect(res.status).toBe(403);
  });

  it("natal: forwards chartData.positions as natalPositions to upstream", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    vi.mocked(prisma.person.findUnique).mockResolvedValue({
      id: "p1",
      userId: "user-1",
      chartData: {
        positions: [
          { name: "Sun", longitude: 12.5, latitude: 0, speed: 1, sign: "Aries" },
          { name: "Moon", longitude: 200.1, latitude: -3, speed: 13, sign: "Libra" },
        ],
      },
    } as never);
    const { POST } = await import("@/app/api/now/transits-to-natal/route");
    await POST(
      postRequest({ personId: "p1", momentUTC: "2026-04-27T00:00:00Z" }),
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/transits-to-natal$/);
    expect((init as RequestInit).method).toBe("POST");
    const body = JSON.parse(((init as RequestInit).body as string) ?? "{}");
    expect(body.momentUTC).toBe("2026-04-27T00:00:00Z");
    expect(body.natalPositions).toEqual([
      { name: "Sun", longitude: 12.5 },
      { name: "Moon", longitude: 200.1 },
    ]);
  });

  it("natal: returns 400 when chartData.positions is missing", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    vi.mocked(prisma.person.findUnique).mockResolvedValue({
      id: "p1",
      userId: "user-1",
      chartData: null, // natal not yet calculated
    } as never);
    const { POST } = await import("@/app/api/now/transits-to-natal/route");
    const res = await POST(
      postRequest({ personId: "p1", momentUTC: "2026-04-27T00:00:00Z" }),
    );
    expect(res.status).toBe(400);
  });

  it("forwards request.signal to upstream fetch (API-06)", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    vi.mocked(prisma.person.findUnique).mockResolvedValue({
      id: "p1",
      userId: "user-1",
      chartData: { positions: [{ name: "Sun", longitude: 12.5 }] },
    } as never);
    const req = postRequest({ personId: "p1", momentUTC: "2026-04-27T00:00:00Z" });
    const { POST } = await import("@/app/api/now/transits-to-natal/route");
    await POST(req);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/transits-to-natal"),
      expect.objectContaining({
        signal: req.signal,
        method: "POST",
        headers: expect.objectContaining({ "x-api-key": "test-key" }),
      }),
    );
  });

  it("returns 499 on AbortError", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    vi.mocked(prisma.person.findUnique).mockResolvedValue({
      id: "p1",
      userId: "user-1",
      chartData: { positions: [{ name: "Sun", longitude: 12.5 }] },
    } as never);
    const abortErr = new Error("aborted");
    abortErr.name = "AbortError";
    fetchMock.mockRejectedValueOnce(abortErr);
    const { POST } = await import("@/app/api/now/transits-to-natal/route");
    const res = await POST(
      postRequest({ personId: "p1", momentUTC: "2026-04-27T00:00:00Z" }),
    );
    expect(res.status).toBe(499);
  });

  it("returns 502 on non-AbortError network failure", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    vi.mocked(prisma.person.findUnique).mockResolvedValue({
      id: "p1",
      userId: "user-1",
      chartData: { positions: [{ name: "Sun", longitude: 12.5 }] },
    } as never);
    fetchMock.mockRejectedValueOnce(new Error("ECONNREFUSED"));
    const { POST } = await import("@/app/api/now/transits-to-natal/route");
    const res = await POST(
      postRequest({ personId: "p1", momentUTC: "2026-04-27T00:00:00Z" }),
    );
    expect(res.status).toBe(502);
  });
});
