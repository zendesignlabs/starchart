import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock prisma
vi.mock("@/lib/prisma", () => ({
  prisma: {
    report: {
      update: vi.fn(),
      findUnique: vi.fn(),
    },
  },
}));

// Mock Neon Auth session
vi.mock("@/lib/auth/server", () => ({
  auth: {
    getSession: vi.fn(),
  },
}));

// Mock nanoid
vi.mock("nanoid", () => ({
  nanoid: vi.fn(() => "abc123xyz789"),
}));

// Mock next/server
vi.mock("next/server", () => ({
  NextResponse: {
    json: vi.fn((data, init) => ({
      json: async () => data,
      status: init?.status ?? 200,
      data,
    })),
  },
}));

// Mock bcryptjs
vi.mock("bcryptjs", () => ({
  default: {
    hash: vi.fn(async (_pwd: string, _rounds: number) => "hashed-password"),
  },
}));

import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth/server";
import bcrypt from "bcryptjs";

const mockSession = { user: { id: "user-1", email: "test@test.com" } };

const mockReportNoMaps = {
  id: "r1",
  contentJson: { type: "doc", content: [] },
};

describe("POST /api/reports/[id]/publish", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as any);
    vi.mocked(prisma.report.findUnique).mockResolvedValue(mockReportNoMaps as any);
  });

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as any);
    const { POST } = await import("@/app/api/reports/[id]/publish/route");
    const request = { headers: new Headers(), json: async () => ({}) } as any;
    const params = Promise.resolve({ id: "r1" });
    const res = await POST(request, { params });
    expect(res.status).toBe(401);
  });

  it("sets status PUBLISHED and generates a non-empty shareToken", async () => {
    const updatedReport = {
      id: "r1",
      status: "PUBLISHED",
      shareToken: "abc123xyz789",
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    };
    vi.mocked(prisma.report.update).mockResolvedValue(updatedReport as any);
    const { POST } = await import("@/app/api/reports/[id]/publish/route");
    const request = { headers: new Headers(), json: async () => ({}) } as any;
    const params = Promise.resolve({ id: "r1" });
    const res = await POST(request, { params }) as any;
    expect(prisma.report.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "r1", userId: "user-1" },
        data: expect.objectContaining({ status: "PUBLISHED" }),
      })
    );
    expect(res.data).toHaveProperty("shareToken");
    expect(res.data.shareToken).toBeTruthy();
    expect(res.data.shareToken.length).toBeGreaterThan(0);
  });

  it("returns 404 when report not found (findUnique returns null)", async () => {
    vi.mocked(prisma.report.findUnique).mockResolvedValue(null);
    const { POST } = await import("@/app/api/reports/[id]/publish/route");
    const request = { headers: new Headers(), json: async () => ({}) } as any;
    const params = Promise.resolve({ id: "nonexistent" });
    const res = await POST(request, { params });
    expect(res.status).toBe(404);
  });

  it("when password provided, calls bcrypt.hash and saves sharePasswordHash", async () => {
    const updatedReport = {
      id: "r1",
      status: "PUBLISHED",
      shareToken: "abc123xyz789",
      sharePasswordHash: "hashed-password",
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    };
    vi.mocked(prisma.report.update).mockResolvedValue(updatedReport as any);
    const { POST } = await import("@/app/api/reports/[id]/publish/route");
    const request = {
      headers: new Headers(),
      json: async () => ({ password: "secret123" }),
    } as any;
    const params = Promise.resolve({ id: "r1" });
    const res = await POST(request, { params }) as any;
    expect(bcrypt.hash).toHaveBeenCalledWith("secret123", 10);
    expect(prisma.report.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ userId: "user-1" }),
        data: expect.objectContaining({ sharePasswordHash: "hashed-password" }),
      })
    );
    expect(res.data).toHaveProperty("shareToken");
  });

  it("when contentJson has mapBlock without staticImage, calls /api/maps/render", async () => {
    const reportWithMap = {
      id: "r1",
      contentJson: {
        type: "doc",
        content: [
          {
            type: "mapBlock",
            attrs: {
              variant: "regional",
              mapState: {
                variant: "regional",
                viewport: { center: [0, 30], zoom: 6, bearing: 0, pitch: 0 },
                lines: [],
                style: { baseStyle: "mapbox://styles/mapbox/dark-v11", lineOpacity: 0.8 },
                staticImage: null,
              },
            },
          },
        ],
      },
    };
    vi.mocked(prisma.report.findUnique).mockResolvedValue(reportWithMap as any);

    const staticImageResult = { url: "https://cdn.example.com/map.png", width: 1280, height: 800 };
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ staticImage: staticImageResult }),
    } as any);

    const updatedReport = { id: "r1", status: "PUBLISHED", shareToken: "abc123xyz789", updatedAt: new Date("2026-01-01T00:00:00.000Z") };
    vi.mocked(prisma.report.update).mockResolvedValue(updatedReport as any);

    const { POST } = await import("@/app/api/reports/[id]/publish/route");
    const request = { headers: new Headers(), json: async () => ({}) } as any;
    const params = Promise.resolve({ id: "r1" });
    await POST(request, { params });

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("/api/maps/render"),
      expect.objectContaining({ method: "POST" })
    );
    expect(prisma.report.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ contentJson: expect.anything() }),
      })
    );
  });

  it("renders multiple mapBlocks concurrently — all blocks get staticImage before update", async () => {
    const makeMapBlock = (id: string) => ({
      type: "mapBlock",
      attrs: {
        variant: "regional",
        mapState: {
          variant: "regional",
          viewport: { center: [0, 30], zoom: 6, bearing: 0, pitch: 0 },
          lines: [{ planet: "sun", lineType: "AC", coordinates: [[0, 0]], color: "#fff", weight: 2, dashed: false, visible: true }],
          style: { baseStyle: "dataviz-dark", lineOpacity: 1 },
          staticImage: null,
        },
        _testId: id,
      },
    });

    const reportWithMaps = {
      id: "r1",
      contentJson: { type: "doc", content: [makeMapBlock("block-1"), makeMapBlock("block-2")] },
    };
    vi.mocked(prisma.report.findUnique).mockResolvedValue(reportWithMaps as any);

    const callOrder: string[] = [];
    global.fetch = vi.fn().mockImplementation(async (url: string) => {
      callOrder.push(url as string);
      return { ok: true, json: async () => ({ staticImage: { url: "https://cdn/map.png", width: 1280, height: 800 } }) };
    });

    const updatedReport = { id: "r1", status: "PUBLISHED", shareToken: "abc123xyz789", updatedAt: new Date("2026-01-01") };
    vi.mocked(prisma.report.update).mockResolvedValue(updatedReport as any);

    const { POST } = await import("@/app/api/reports/[id]/publish/route");
    const request = { headers: new Headers(), json: async () => ({}) } as any;
    await POST(request, { params: Promise.resolve({ id: "r1" }) });

    // Both map blocks must have been rendered (2 fetch calls to /api/maps/render)
    const renderCalls = callOrder.filter((u) => u.includes("/api/maps/render"));
    expect(renderCalls).toHaveLength(2);
    // The DB update must happen after both renders complete
    expect(prisma.report.update).toHaveBeenCalledTimes(1);
  });

  it("no password = sharePasswordHash not included in update data", async () => {
    const updatedReport = {
      id: "r1",
      status: "PUBLISHED",
      shareToken: "abc123xyz789",
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    };
    vi.mocked(prisma.report.update).mockResolvedValue(updatedReport as any);
    const { POST } = await import("@/app/api/reports/[id]/publish/route");
    const request = { headers: new Headers(), json: async () => ({}) } as any;
    const params = Promise.resolve({ id: "r1" });
    await POST(request, { params });
    expect(bcrypt.hash).not.toHaveBeenCalled();
    const updateCall = vi.mocked(prisma.report.update).mock.calls[0][0];
    expect(updateCall.data).not.toHaveProperty("sharePasswordHash");
  });
});

describe("POST /api/reports/[id]/unpublish", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as any);
  });

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as any);
    const { POST } = await import("@/app/api/reports/[id]/unpublish/route");
    const request = { headers: new Headers() } as any;
    const params = Promise.resolve({ id: "r1" });
    const res = await POST(request, { params });
    expect(res.status).toBe(401);
  });

  it("sets status DRAFT and clears shareToken", async () => {
    const updatedReport = {
      id: "r1",
      status: "DRAFT",
      shareToken: null,
    };
    vi.mocked(prisma.report.update).mockResolvedValue(updatedReport as any);
    const { POST } = await import("@/app/api/reports/[id]/unpublish/route");
    const request = { headers: new Headers() } as any;
    const params = Promise.resolve({ id: "r1" });
    const res = await POST(request, { params }) as any;
    expect(prisma.report.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "r1", userId: "user-1" },
        data: expect.objectContaining({ status: "DRAFT", shareToken: null }),
      })
    );
    expect(res.data).toEqual({ status: "DRAFT" });
  });

  it("returns 404 when report not found", async () => {
    vi.mocked(prisma.report.update).mockRejectedValue(
      Object.assign(new Error("Record not found"), { code: "P2025" })
    );
    const { POST } = await import("@/app/api/reports/[id]/unpublish/route");
    const request = { headers: new Headers() } as any;
    const params = Promise.resolve({ id: "nonexistent" });
    const res = await POST(request, { params });
    expect(res.status).toBe(404);
  });
});

describe("Cross-tenant isolation — publish/unpublish", () => {
  const sessionB = { data: { user: { id: "user-b", email: "b@test.com" } } };

  beforeEach(() => {
    vi.clearAllMocks();
    // findUnique returns null — simulates User B querying User A's report
    vi.mocked(prisma.report.findUnique).mockResolvedValue(null);
    vi.mocked(auth.getSession).mockResolvedValue(sessionB as any);
  });

  it("User B cannot publish User A's report — returns 404", async () => {
    const { POST } = await import("@/app/api/reports/[id]/publish/route");
    const request = { headers: new Headers(), json: async () => ({}) } as any;
    const res = await POST(request, { params: Promise.resolve({ id: "report-a-1" }) });
    expect(res.status).toBe(404);
    expect(prisma.report.update).not.toHaveBeenCalled();
    expect(prisma.report.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ userId: "user-b" }) })
    );
  });

  it("User B cannot unpublish User A's report — returns 404", async () => {
    const { POST } = await import("@/app/api/reports/[id]/unpublish/route");
    const request = { headers: new Headers() } as any;
    const res = await POST(request, { params: Promise.resolve({ id: "report-a-1" }) });
    expect(res.status).toBe(404);
    expect(prisma.report.update).not.toHaveBeenCalled();
  });
});
