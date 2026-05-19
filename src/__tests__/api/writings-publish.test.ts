import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock prisma
vi.mock("@/lib/prisma", () => ({
  prisma: {
    writing: {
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

const mockWritingNoMaps = {
  id: "w1",
  title: "Test Writing",
  shareToken: null,
  contentJson: { type: "doc", content: [] },
  chartContextsJson: [],
};

describe("POST /api/writings/[id]/publish", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as any);
    vi.mocked(prisma.writing.findUnique).mockResolvedValue(mockWritingNoMaps as any);
  });

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as any);
    const { POST } = await import("@/app/api/writings/[id]/publish/route");
    const request = { headers: new Headers(), json: async () => ({}) } as any;
    const params = Promise.resolve({ id: "w1" });
    const res = await POST(request, { params });
    expect(res.status).toBe(401);
  });

  it("sets status PUBLISHED and generates a non-empty shareToken", async () => {
    const updatedWriting = {
      id: "w1",
      status: "PUBLISHED",
      shareToken: "abc123xyz789",
      updatedAt: new Date(),
    };
    vi.mocked(prisma.writing.update).mockResolvedValue(updatedWriting as any);
    const { POST } = await import("@/app/api/writings/[id]/publish/route");
    const request = { headers: new Headers(), json: async () => ({}) } as any;
    const params = Promise.resolve({ id: "w1" });
    const res = await POST(request, { params }) as any;
    expect(prisma.writing.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "w1", userId: "user-1" },
        data: expect.objectContaining({ status: "PUBLISHED" }),
      })
    );
    expect(res.data).toHaveProperty("shareToken");
    expect(res.data.shareToken).toBeTruthy();
    expect(res.data.shareToken.length).toBeGreaterThan(0);
  });

  it("returns 404 when writing not found (findUnique returns null)", async () => {
    vi.mocked(prisma.writing.findUnique).mockResolvedValue(null);
    const { POST } = await import("@/app/api/writings/[id]/publish/route");
    const request = { headers: new Headers(), json: async () => ({}) } as any;
    const params = Promise.resolve({ id: "nonexistent" });
    const res = await POST(request, { params });
    expect(res.status).toBe(404);
  });

  it("when password provided, calls bcrypt.hash and saves sharePasswordHash", async () => {
    const updatedWriting = {
      id: "w1",
      status: "PUBLISHED",
      shareToken: "abc123xyz789",
      sharePasswordHash: "hashed-password",
      updatedAt: new Date(),
    };
    vi.mocked(prisma.writing.update).mockResolvedValue(updatedWriting as any);
    const { POST } = await import("@/app/api/writings/[id]/publish/route");
    const request = {
      headers: new Headers(),
      json: async () => ({ password: "secret123" }),
    } as any;
    const params = Promise.resolve({ id: "w1" });
    const res = await POST(request, { params }) as any;
    expect(bcrypt.hash).toHaveBeenCalledWith("secret123", 10);
    expect(prisma.writing.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ sharePasswordHash: "hashed-password" }),
      })
    );
    expect(res.data).toHaveProperty("shareToken");
  });

  it("no password = sharePasswordHash not included in update data", async () => {
    const updatedWriting = {
      id: "w1",
      status: "PUBLISHED",
      shareToken: "abc123xyz789",
      updatedAt: new Date(),
    };
    vi.mocked(prisma.writing.update).mockResolvedValue(updatedWriting as any);
    const { POST } = await import("@/app/api/writings/[id]/publish/route");
    const request = { headers: new Headers(), json: async () => ({}) } as any;
    const params = Promise.resolve({ id: "w1" });
    await POST(request, { params });
    expect(bcrypt.hash).not.toHaveBeenCalled();
    const updateCall = vi.mocked(prisma.writing.update).mock.calls[0][0];
    expect(updateCall.data).not.toHaveProperty("sharePasswordHash");
  });
});
