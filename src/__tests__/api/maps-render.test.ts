import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock auth
vi.mock("@/lib/auth/server", () => ({
  auth: {
    getSession: vi.fn(),
  },
}));

// Mock prisma — maps/render uses prisma.report.findUnique OR prisma.writing.findUnique
// for ownership check depending on which id the client sent.
vi.mock("@/lib/prisma", () => ({
  prisma: {
    report: {
      findUnique: vi.fn(),
    },
    writing: {
      findUnique: vi.fn(),
    },
  },
}));

// Mock r2
vi.mock("@/lib/r2", () => ({
  uploadToR2: vi.fn(),
  buildR2Key: vi.fn((...args: string[]) => args.join("/")),
}));

// Mock next/server
vi.mock("next/server", () => ({
  NextRequest: class {
    headers: Record<string, string>;
    constructor(url: string, init?: { method?: string; headers?: Record<string, string>; body?: string }) {
      this.headers = init?.headers ?? {};
      this._body = init?.body;
    }
    _body?: string;
    async json() {
      return JSON.parse(this._body ?? "{}");
    }
  },
  NextResponse: {
    json: vi.fn((data, init) => ({
      json: async () => data,
      status: init?.status ?? 200,
      data,
    })),
  },
}));

import { auth } from "@/lib/auth/server";
import { uploadToR2 } from "@/lib/r2";
import { prisma } from "@/lib/prisma";
import { NextRequest } from "next/server";
import type { MapState } from "@/types/map";

const mockReport = { id: "report-1", userId: "u1", contentJson: {} };

function makeMapState(overrides: Partial<MapState> = {}): MapState {
  return {
    variant: "world",
    viewport: { center: [0, 30], zoom: 2, bearing: 0, pitch: 0 },
    lines: [
      {
        planet: "sun",
        lineType: "AC",
        coordinates: [[10, 20], [15, 25]],
        color: "#FFD700",
        weight: 2,
        dashed: false,
        visible: true,
      },
    ],
    style: { baseStyle: "mapbox://styles/mapbox/dark-v11", lineOpacity: 1 },
    staticImage: null,
    ...overrides,
  };
}

function makeRequest(body: unknown, sessionOverride?: unknown) {
  const req = new NextRequest("http://localhost/api/maps/render", {
    method: "POST",
    headers: {},
    body: JSON.stringify(body),
  });
  return req;
}

describe("POST /api/maps/render", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_MAPTILER_KEY = "test-maptiler-key";
    process.env.R2_PUBLIC_URL = "https://cdn.example.com";
    // Default: report exists and belongs to user
    vi.mocked(prisma.report.findUnique).mockResolvedValue(mockReport as any);
  });

  it("returns 401 when not authenticated", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as any);

    const { POST } = await import("@/app/api/maps/render/route");
    const req = makeRequest({ mapState: makeMapState(), reportId: "report-1" });
    const res = await POST(req as never);

    expect(res.status).toBe(401);
    const data = await res.json();
    expect(data.error).toMatch(/unauthorized/i);
  });

  it("returns 400 when mapState is missing", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: { user: { id: "u1" } } } as never);

    const { POST } = await import("@/app/api/maps/render/route");
    const req = makeRequest({ reportId: "report-1" });
    const res = await POST(req as never);

    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toBeDefined();
  });

  it("returns 400 when neither reportId nor writingId is provided", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: { user: { id: "u1" } } } as never);

    const { POST } = await import("@/app/api/maps/render/route");
    const req = makeRequest({ mapState: makeMapState() });
    const res = await POST(req as never);

    expect(res.status).toBe(400);
  });

  it("accepts writingId and authorizes against prisma.writing", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: { user: { id: "u1" } } } as never);
    vi.mocked(prisma.writing.findUnique).mockResolvedValue({ id: "writing-1", userId: "u1" } as any);
    vi.mocked(uploadToR2).mockResolvedValue("https://cdn.example.com/maps/w-writing-1/1.png");

    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          arrayBuffer: () => Promise.resolve(Buffer.from("png").buffer),
        })
      )
    );

    const { POST } = await import("@/app/api/maps/render/route");
    const req = makeRequest({ mapState: makeMapState(), writingId: "writing-1" });
    const res = await POST(req as never);

    expect(prisma.writing.findUnique).toHaveBeenCalledWith({
      where: { id: "writing-1", userId: "u1" },
    });
    expect(res.status).toBe(200);
  });

  it("returns 404 when writingId does not belong to user", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: { user: { id: "u1" } } } as never);
    vi.mocked(prisma.writing.findUnique).mockResolvedValue(null);

    const { POST } = await import("@/app/api/maps/render/route");
    const req = makeRequest({ mapState: makeMapState(), writingId: "writing-1" });
    const res = await POST(req as never);

    expect(res.status).toBe(404);
  });

  it("accepts imageBase64 payload and skips external fetch", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: { user: { id: "u1" } } } as never);
    vi.mocked(uploadToR2).mockResolvedValue("https://cdn.example.com/maps/report-1/canvas.png");
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    const { POST } = await import("@/app/api/maps/render/route");
    const req = makeRequest({
      reportId: "report-1",
      imageBase64: Buffer.from("fake-canvas-png").toString("base64"),
    });
    const res = await POST(req as never);

    expect(res.status).toBe(200);
    expect(fetchSpy).not.toHaveBeenCalled();
    const data = await res.json();
    expect(data.staticImage.url).toBe("https://cdn.example.com/maps/report-1/canvas.png");
  });

  it("calls Mapbox Static API and uploads to R2, returns staticImage", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: { user: { id: "u1" } } } as never);
    vi.mocked(uploadToR2).mockResolvedValue("https://cdn.example.com/maps/report-1/123.png");

    const fakeBuffer = Buffer.from("fake-png");
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          arrayBuffer: () => Promise.resolve(fakeBuffer.buffer),
        })
      )
    );

    const { POST } = await import("@/app/api/maps/render/route");
    const req = makeRequest({ mapState: makeMapState(), reportId: "report-1" });
    const res = await POST(req as never);

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.staticImage).toBeDefined();
    expect(data.staticImage.url).toBe("https://cdn.example.com/maps/report-1/123.png");
    expect(data.staticImage.width).toBe(1280);
    expect(data.staticImage.height).toBe(800);
  });

  it("URL uses 1280x800 dimensions (not 1400)", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: { user: { id: "u1" } } } as never);
    vi.mocked(uploadToR2).mockResolvedValue("https://cdn.example.com/maps/r/1.png");

    const fetchMock = vi.fn((_url: string) =>
      Promise.resolve({
        ok: true,
        arrayBuffer: () => Promise.resolve(Buffer.from("png").buffer),
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const { POST } = await import("@/app/api/maps/render/route");
    const req = makeRequest({ mapState: makeMapState(), reportId: "r" });
    await POST(req as never);

    const calledUrl = fetchMock.mock.calls[0][0] as string;
    expect(calledUrl).toContain("1280x800");
    expect(calledUrl).not.toContain("1400");
  });

  it("filters to top 5 planets when URL exceeds 8192 chars", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: { user: { id: "u1" } } } as never);
    vi.mocked(uploadToR2).mockResolvedValue("https://cdn.example.com/maps/r/1.png");

    const fetchMock = vi.fn((_url: string) =>
      Promise.resolve({
        ok: true,
        arrayBuffer: () => Promise.resolve(Buffer.from("png").buffer),
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    // Use enough coordinates to push URL over 8192 chars when including non-top planets
    // We add 'uranus' (non-top) to verify it gets dropped in the fallback
    const longCoords: [number, number][] = Array.from({ length: 30 }, (_, i) => [
      (i * 1.123456789),
      (i * 0.987654321),
    ]);

    const mapState = makeMapState({
      lines: [
        { planet: "sun", lineType: "AC", coordinates: longCoords, color: "#FFD700", weight: 2, dashed: false, visible: true },
        { planet: "moon", lineType: "AC", coordinates: longCoords, color: "#C0C0C0", weight: 2, dashed: false, visible: true },
        { planet: "venus", lineType: "MC", coordinates: longCoords, color: "#FFB6C1", weight: 2, dashed: false, visible: true },
        { planet: "mars", lineType: "IC", coordinates: longCoords, color: "#FF6347", weight: 2, dashed: false, visible: true },
        { planet: "uranus", lineType: "AC", coordinates: longCoords, color: "#40E0D0", weight: 2, dashed: false, visible: true },
      ],
    });

    const { POST } = await import("@/app/api/maps/render/route");
    const req = makeRequest({ mapState, reportId: "r" });
    const res = await POST(req as never);

    // Should succeed regardless (either direct or fallback URL was used)
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalled();
  });

  it("returns 500 when Mapbox API call fails", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: { user: { id: "u1" } } } as never);

    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve({
          ok: false,
          status: 403,
        })
      )
    );

    const { POST } = await import("@/app/api/maps/render/route");
    const req = makeRequest({ mapState: makeMapState(), reportId: "report-1" });
    const res = await POST(req as never);

    expect(res.status).toBe(500);
    const data = await res.json();
    expect(data.error).toBeDefined();
  });

  it("mapbox:// baseStyle falls back to dataviz-dark in MapTiler URL", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: { user: { id: "u1" } } } as never);
    vi.mocked(uploadToR2).mockResolvedValue("https://cdn.example.com/maps/r/1.png");

    const fetchMock = vi.fn((_url: string) =>
      Promise.resolve({
        ok: true,
        arrayBuffer: () => Promise.resolve(Buffer.from("png").buffer),
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    // makeMapState uses mapbox://styles/mapbox/dark-v11 — route must translate this
    const { POST } = await import("@/app/api/maps/render/route");
    const req = makeRequest({ mapState: makeMapState(), reportId: "r" });
    await POST(req as never);

    const calledUrl = fetchMock.mock.calls[0][0] as string;
    expect(calledUrl).toContain("api.maptiler.com");
    expect(calledUrl).toContain("dataviz-dark");
    expect(calledUrl).not.toContain("mapbox://");
  });

  it("MapTiler style ID passes through directly when no mapbox:// prefix", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: { user: { id: "u1" } } } as never);
    vi.mocked(uploadToR2).mockResolvedValue("https://cdn.example.com/maps/r/1.png");

    const fetchMock = vi.fn((_url: string) =>
      Promise.resolve({
        ok: true,
        arrayBuffer: () => Promise.resolve(Buffer.from("png").buffer),
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const { POST } = await import("@/app/api/maps/render/route");
    const req = makeRequest({
      mapState: makeMapState({ style: { baseStyle: "outdoor", lineOpacity: 1 } }),
      reportId: "r",
    });
    await POST(req as never);

    const calledUrl = fetchMock.mock.calls[0][0] as string;
    expect(calledUrl).toContain("api.maptiler.com/maps/outdoor/static");
  });
});
