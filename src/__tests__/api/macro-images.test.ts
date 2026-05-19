import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock prisma
vi.mock("@/lib/prisma", () => ({
  prisma: {
    macro: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
}));

// Mock Neon Auth session
vi.mock("@/lib/auth/server", () => ({
  auth: {
    getSession: vi.fn(),
  },
}));

// Mock r2 module
vi.mock("@/lib/r2", () => ({
  uploadToR2: vi.fn().mockResolvedValue("https://r2.example.com/macros/id/file.jpg"),
  buildR2Key: vi.fn((...args: string[]) => args.join("/")),
  r2: { send: vi.fn().mockResolvedValue({}) },
}));

// Mock nanoid
vi.mock("nanoid", () => ({
  nanoid: vi.fn().mockReturnValue("abc123"),
}));

// Mock next/server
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

import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth/server";
import { uploadToR2, r2 } from "@/lib/r2";

const mockSession = { user: { id: "user-1", email: "test@test.com" } };

const mockMacro = {
  id: "macro-1",
  title: "Sun/MC",
  category: "planet-angle",
  triggerKey: "sun-mc",
  layout: "SINGLE",
  images: [],
  tags: {},
  contentJson: { type: "doc", content: [] },
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
};

const mockMacroWithImages = {
  ...mockMacro,
  images: [
    { url: "https://r2.example.com/macros/macro-1/existing.jpg", key: "macros/macro-1/existing.jpg", alt: "Existing", caption: "" },
  ],
};

function makeFileFormData(name: string, type: string, size: number): FormData {
  const content = new Uint8Array(size);
  const file = new File([content], name, { type });
  const fd = new FormData();
  fd.append("file", file);
  return fd;
}

describe("POST /api/macros/[id]/images", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as any);
    vi.mocked(prisma.macro.findUnique).mockResolvedValue(mockMacro as any);
    vi.mocked(prisma.macro.update).mockResolvedValue(mockMacro as any);
    vi.mocked(uploadToR2).mockResolvedValue("https://r2.example.com/macros/macro-1/abc123.jpg");
  });

  it("returns 401 if no session", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as any);
    const { POST } = await import("@/app/api/macros/[id]/images/route");
    const fd = makeFileFormData("photo.jpg", "image/jpeg", 1024);
    const request = {
      headers: new Headers(),
      formData: async () => fd,
    } as any;
    const params = Promise.resolve({ id: "macro-1" });
    const res = await POST(request, { params });
    expect(res.status).toBe(401);
  });

  it("returns 400 for non-image file type", async () => {
    const { POST } = await import("@/app/api/macros/[id]/images/route");
    const fd = makeFileFormData("doc.pdf", "application/pdf", 1024);
    const request = {
      headers: new Headers(),
      formData: async () => fd,
    } as any;
    const params = Promise.resolve({ id: "macro-1" });
    const res = await POST(request, { params });
    expect(res.status).toBe(400);
    expect((res as any).data.error).toMatch(/Invalid file type/i);
  });

  it("returns 400 for file > 10MB", async () => {
    const { POST } = await import("@/app/api/macros/[id]/images/route");
    const fd = makeFileFormData("big.jpg", "image/jpeg", 11 * 1024 * 1024);
    const request = {
      headers: new Headers(),
      formData: async () => fd,
    } as any;
    const params = Promise.resolve({ id: "macro-1" });
    const res = await POST(request, { params });
    expect(res.status).toBe(400);
    expect((res as any).data.error).toMatch(/File too large/i);
  });

  it("uploads file to R2 and appends to macro.images", async () => {
    const { POST } = await import("@/app/api/macros/[id]/images/route");
    const fd = makeFileFormData("photo.jpg", "image/jpeg", 1024);
    const request = {
      headers: new Headers(),
      formData: async () => fd,
    } as any;
    const params = Promise.resolve({ id: "macro-1" });
    const res = await POST(request, { params }) as any;
    expect(res.status).toBe(200);
    expect(uploadToR2).toHaveBeenCalledWith(
      expect.stringMatching(/macros\/macro-1\//),
      expect.anything(),
      "image/jpeg"
    );
    expect(prisma.macro.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "macro-1", userId: "user-1" },
        data: expect.objectContaining({
          images: expect.arrayContaining([
            expect.objectContaining({ url: expect.any(String), key: expect.any(String), alt: "photo", caption: "" }),
          ]),
        }),
      })
    );
    expect(res.data).toMatchObject({ url: expect.any(String), key: expect.any(String), alt: "photo", caption: "" });
  });

  it("returns 404 if macro not found", async () => {
    vi.mocked(prisma.macro.findUnique).mockResolvedValue(null);
    const { POST } = await import("@/app/api/macros/[id]/images/route");
    const fd = makeFileFormData("photo.jpg", "image/jpeg", 1024);
    const request = {
      headers: new Headers(),
      formData: async () => fd,
    } as any;
    const params = Promise.resolve({ id: "nonexistent" });
    const res = await POST(request, { params });
    expect(res.status).toBe(404);
  });
});

describe("DELETE /api/macros/[id]/images", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as any);
    vi.mocked(prisma.macro.findUnique).mockResolvedValue(mockMacroWithImages as any);
    vi.mocked(prisma.macro.update).mockResolvedValue(mockMacro as any);
    vi.mocked(r2.send).mockResolvedValue({} as any);
  });

  it("returns 401 if no session", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as any);
    const { DELETE } = await import("@/app/api/macros/[id]/images/route");
    const request = {
      headers: new Headers(),
      json: async () => ({ key: "macros/macro-1/existing.jpg" }),
    } as any;
    const params = Promise.resolve({ id: "macro-1" });
    const res = await DELETE(request, { params });
    expect(res.status).toBe(401);
  });

  it("removes image from R2 and macro.images array", async () => {
    const { DELETE } = await import("@/app/api/macros/[id]/images/route");
    const request = {
      headers: new Headers(),
      json: async () => ({ key: "macros/macro-1/existing.jpg" }),
    } as any;
    const params = Promise.resolve({ id: "macro-1" });
    const res = await DELETE(request, { params }) as any;
    expect(res.status).toBe(200);
    expect(r2.send).toHaveBeenCalled();
    expect(prisma.macro.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "macro-1", userId: "user-1" },
        data: { images: [] },
      })
    );
    expect(res.data).toEqual({ success: true });
  });

  it("returns 404 if image key not found in macro", async () => {
    const { DELETE } = await import("@/app/api/macros/[id]/images/route");
    const request = {
      headers: new Headers(),
      json: async () => ({ key: "macros/macro-1/nonexistent.jpg" }),
    } as any;
    const params = Promise.resolve({ id: "macro-1" });
    const res = await DELETE(request, { params });
    expect(res.status).toBe(404);
  });
});
