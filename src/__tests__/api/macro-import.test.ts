import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock prisma
vi.mock("@/lib/prisma", () => ({
  prisma: {
    macro: {
      findFirst: vi.fn(),
      create: vi.fn(),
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

const mockExportMacro = {
  id: "macro-export-1",
  category: "planet_angle",
  triggerKey: "sun-mc",
  title: "Sun/MC",
  contentJson: { type: "doc", content: [{ type: "paragraph" }] },
  layout: "SINGLE",
  images: [],
  tags: { planets: ["sun"], signs: [], houses: [], lineTypes: [] },
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

function makeRequest(payload: unknown) {
  return new NextRequest("http://localhost/api/macros/import", {
    method: "POST",
    body: JSON.stringify(payload),
    headers: { "Content-Type": "application/json" },
  });
}

describe("POST /api/macros/import", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as any);
  });

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as any);
    const { POST } = await import("@/app/api/macros/import/route");
    const req = makeRequest({ macros: [mockExportMacro] });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("returns 400 when body has no macros array", async () => {
    const { POST } = await import("@/app/api/macros/import/route");
    const req = makeRequest({ not_macros: [] });
    const res = await POST(req) as any;
    expect(res.status).toBe(400);
  });

  it("returns 400 when JSON is malformed", async () => {
    const { POST } = await import("@/app/api/macros/import/route");
    const req = new NextRequest("http://localhost/api/macros/import", {
      method: "POST",
      body: "not valid json {{{",
      headers: { "Content-Type": "application/json" },
    });
    const res = await POST(req) as any;
    expect(res.status).toBe(400);
  });

  it("creates macro when triggerKey does not exist — expects { created: 1, skipped: 0 }", async () => {
    vi.mocked(prisma.macro.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.macro.create).mockResolvedValue(mockExportMacro as any);

    const { POST } = await import("@/app/api/macros/import/route");
    const req = makeRequest({ macros: [mockExportMacro] });
    const res = await POST(req) as any;

    expect(res.status).toBe(200);
    expect(prisma.macro.create).toHaveBeenCalledTimes(1);
    expect(res.data).toEqual(
      expect.objectContaining({ created: 1, skipped: 0 })
    );
  });

  it("skips macro when triggerKey already exists — expects { created: 0, skipped: 1 }", async () => {
    vi.mocked(prisma.macro.findFirst).mockResolvedValue(mockExportMacro as any);

    const { POST } = await import("@/app/api/macros/import/route");
    const req = makeRequest({ macros: [mockExportMacro] });
    const res = await POST(req) as any;

    expect(prisma.macro.create).not.toHaveBeenCalled();
    expect(res.data).toEqual(
      expect.objectContaining({ created: 0, skipped: 1 })
    );
  });

  it("mixed batch — 2 new + 1 existing triggerKey — expects { created: 2, skipped: 1 }", async () => {
    const macro1 = { ...mockExportMacro, id: "m1", triggerKey: "new-key-1" };
    const macro2 = { ...mockExportMacro, id: "m2", triggerKey: "new-key-2" };
    const macro3 = { ...mockExportMacro, id: "m3", triggerKey: "existing-key" };

    vi.mocked(prisma.macro.findFirst).mockImplementation(async (args: any) => {
      if (args.where.triggerKey === "existing-key") return mockExportMacro as any;
      return null;
    });
    vi.mocked(prisma.macro.create).mockResolvedValue(mockExportMacro as any);

    const { POST } = await import("@/app/api/macros/import/route");
    const req = makeRequest({ macros: [macro1, macro2, macro3] });
    const res = await POST(req) as any;

    expect(prisma.macro.create).toHaveBeenCalledTimes(2);
    expect(res.data).toEqual(
      expect.objectContaining({ created: 2, skipped: 1 })
    );
  });

  it("skips individual macros missing required fields and increments errors count", async () => {
    const validMacro = { ...mockExportMacro, triggerKey: "valid-key" };
    const missingCategory = { triggerKey: "missing-cat", title: "No Category" }; // no category
    const missingTitle = { category: "planet-angle", triggerKey: "missing-title" }; // no title
    const missingTriggerKey = { category: "planet-angle", title: "No Key" }; // no triggerKey

    vi.mocked(prisma.macro.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.macro.create).mockResolvedValue(validMacro as any);

    const { POST } = await import("@/app/api/macros/import/route");
    const req = makeRequest({
      macros: [validMacro, missingCategory, missingTitle, missingTriggerKey],
    });
    const res = await POST(req) as any;

    expect(res.status).toBe(200);
    expect(res.data.created).toBe(1);
    expect(res.data.errors).toHaveLength(3);
  });
});
