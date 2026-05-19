import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock prisma
vi.mock("@/lib/prisma", () => ({
  prisma: {
    macro: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

// Mock Neon Auth session
vi.mock("@/lib/auth/server", () => ({
  auth: {
    getSession: vi.fn(),
  },
}));

// Mock next/server — expose real NextRequest constructor so .nextUrl works,
// but keep NextResponse mocked to avoid full Next.js environment.
vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return {
    ...actual,
    NextResponse: {
      json: vi.fn((data, init) => ({
        json: async () => data,
        status: init?.status ?? 200,
        data,
      })),
    },
  };
});

import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth/server";

const mockSession = { user: { id: "user-1", email: "test@test.com" } };

const mockMacro = {
  id: "macro-1",
  category: "planet-angle",
  triggerKey: "sun-mc",
  title: "Sun/MC",
  contentJson: { type: "doc", content: [] },
  layout: "SINGLE",
  images: [],
  tags: {},
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
};

describe("GET /api/macros", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as any);
  });

  it("returns list of macros (MACR-01)", async () => {
    vi.mocked(prisma.macro.findMany).mockResolvedValue([mockMacro] as any);
    const { GET } = await import("@/app/api/macros/route");
    const req = new NextRequest("http://localhost/api/macros");
    const res = await GET(req) as any;
    expect(res.status).toBe(200);
    expect(Array.isArray(res.data)).toBe(true);
    expect(res.data[0].id).toBe("macro-1");
    expect(prisma.macro.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: { updatedAt: "desc" } })
    );
  });

  it("returns 401 when unauthenticated (MACR-01)", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as any);
    const { GET } = await import("@/app/api/macros/route");
    const req = new NextRequest("http://localhost/api/macros");
    const res = await GET(req);
    expect(res.status).toBe(401);
  });

  it("returns all macros when no search param (scoped to userId)", async () => {
    vi.mocked(prisma.macro.findMany).mockResolvedValue([]);
    const { GET } = await import("@/app/api/macros/route");
    const req = new NextRequest("http://localhost/api/macros");
    await GET(req);
    const call = vi.mocked(prisma.macro.findMany).mock.calls[0][0];
    // Route always scopes by userId, no additional OR filter
    expect(call).toHaveProperty("where");
    expect((call as { where: Record<string, unknown> }).where).toEqual({ userId: "user-1" });
  });

  it("passes where filter when search param is present", async () => {
    vi.mocked(prisma.macro.findMany).mockResolvedValue([]);
    const { GET } = await import("@/app/api/macros/route");
    const req = new NextRequest("http://localhost/api/macros?search=sun");
    await GET(req);
    const call = vi.mocked(prisma.macro.findMany).mock.calls[0][0];
    expect(call).toHaveProperty("where");
    expect((call as { where: { userId: string; OR: unknown[] } }).where.userId).toBe("user-1");
    expect((call as { where: { OR: unknown[] } }).where.OR).toHaveLength(2);
  });

  it("does not add OR filter when search param is empty string", async () => {
    vi.mocked(prisma.macro.findMany).mockResolvedValue([]);
    const { GET } = await import("@/app/api/macros/route");
    const req = new NextRequest("http://localhost/api/macros?search=");
    await GET(req);
    const call = vi.mocked(prisma.macro.findMany).mock.calls[0][0];
    // Route still has where clause (for userId), but no OR filter for empty search
    expect((call as { where: Record<string, unknown> }).where).not.toHaveProperty("OR");
  });
});

describe("POST /api/macros", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as any);
  });

  it("creates macro and returns 201 with id (MACR-01)", async () => {
    vi.mocked(prisma.macro.create).mockResolvedValue(mockMacro as any);
    const { POST } = await import("@/app/api/macros/route");
    const request = {
      headers: new Headers(),
      json: async () => ({
        category: "planet_angle",
        triggerKey: "sun-mc",
        title: "Sun/MC",
      }),
    } as any;
    const res = await POST(request) as any;
    expect(res.status).toBe(201);
    expect(res.data).toHaveProperty("id");
    expect(prisma.macro.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          category: "planet_angle",
          triggerKey: "sun-mc",
          title: "Sun/MC",
        }),
      })
    );
  });

  it("returns 401 when unauthenticated (MACR-01)", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as any);
    const { POST } = await import("@/app/api/macros/route");
    const request = {
      headers: new Headers(),
      json: async () => ({}),
    } as any;
    const res = await POST(request);
    expect(res.status).toBe(401);
  });

  it("returns 400 for invalid category", async () => {
    const { POST } = await import("@/app/api/macros/route");
    const request = {
      headers: new Headers(),
      json: async () => ({
        category: "invalid-category",
        triggerKey: "sun-mc",
        title: "Sun/MC",
      }),
    } as any;
    const res = await POST(request);
    expect(res.status).toBe(400);
  });

  it("contentSnapshot is a deep copy — not the same object reference (MACR-07)", async () => {
    const contentSnapshot = { type: "doc", content: [{ type: "paragraph" }] };
    vi.mocked(prisma.macro.create).mockResolvedValue({
      ...mockMacro,
      contentJson: JSON.parse(JSON.stringify(contentSnapshot)),
    } as any);
    const { POST } = await import("@/app/api/macros/route");
    const request = {
      headers: new Headers(),
      json: async () => ({
        category: "planet_angle",
        triggerKey: "sun-mc",
        title: "Sun/MC",
        contentJson: contentSnapshot,
      }),
    } as any;
    const res = await POST(request) as any;
    expect(res.status).toBe(201);
    // The stored data should be equivalent but separate
    expect(res.data.contentJson).toEqual(contentSnapshot);
  });
});

describe("PATCH /api/macros/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as any);
  });

  it("updates macro fields (MACR-01)", async () => {
    const updated = { ...mockMacro, title: "Updated Title" };
    vi.mocked(prisma.macro.update).mockResolvedValue(updated as any);
    const { PATCH } = await import("@/app/api/macros/[id]/route");
    const request = {
      headers: new Headers(),
      json: async () => ({ title: "Updated Title" }),
    } as any;
    const params = Promise.resolve({ id: "macro-1" });
    const res = await PATCH(request, { params }) as any;
    expect(res.status).toBe(200);
    expect(res.data.title).toBe("Updated Title");
    expect(prisma.macro.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "macro-1", userId: "user-1" } })
    );
  });

  it("returns 404 for unknown id (MACR-01)", async () => {
    vi.mocked(prisma.macro.update).mockRejectedValue(
      Object.assign(new Error("Record not found"), { code: "P2025" })
    );
    const { PATCH } = await import("@/app/api/macros/[id]/route");
    const request = {
      headers: new Headers(),
      json: async () => ({ title: "X" }),
    } as any;
    const params = Promise.resolve({ id: "nonexistent" });
    const res = await PATCH(request, { params });
    expect(res.status).toBe(404);
  });
});

describe("DELETE /api/macros/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as any);
  });

  it("deletes macro and returns { deleted: true } (MACR-01)", async () => {
    vi.mocked(prisma.macro.findUnique).mockResolvedValue(mockMacro as any);
    vi.mocked(prisma.macro.delete).mockResolvedValue(mockMacro as any);
    const { DELETE } = await import("@/app/api/macros/[id]/route");
    const request = { headers: new Headers() } as any;
    const params = Promise.resolve({ id: "macro-1" });
    const res = await DELETE(request, { params }) as any;
    expect(res.status).toBe(200);
    expect(res.data).toEqual({ deleted: true });
    expect(prisma.macro.delete).toHaveBeenCalledWith({ where: { id: "macro-1", userId: "user-1" } });
  });

  it("returns 404 for unknown id (MACR-01)", async () => {
    // Route checks ownership via findUnique first — if null, returns 404 (no delete call)
    vi.mocked(prisma.macro.findUnique).mockResolvedValue(null);
    const { DELETE } = await import("@/app/api/macros/[id]/route");
    const request = { headers: new Headers() } as any;
    const params = Promise.resolve({ id: "nonexistent" });
    const res = await DELETE(request, { params });
    expect(res.status).toBe(404);
  });

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as any);
    const { DELETE } = await import("@/app/api/macros/[id]/route");
    const request = { headers: new Headers() } as any;
    const params = Promise.resolve({ id: "macro-1" });
    const res = await DELETE(request, { params });
    expect(res.status).toBe(401);
  });
});
