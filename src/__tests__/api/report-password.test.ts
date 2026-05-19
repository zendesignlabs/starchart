import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock prisma
vi.mock("@/lib/prisma", () => ({
  prisma: {
    report: {
      findUnique: vi.fn(),
    },
  },
}));

// Mock bcryptjs
vi.mock("bcryptjs", () => ({
  default: {
    compare: vi.fn(),
  },
}));

// Mock next/server with cookie support
vi.mock("next/server", () => ({
  NextRequest: class {
    headers: Record<string, string>;
    _body?: string;
    constructor(
      _url: string,
      init?: { method?: string; headers?: Record<string, string>; body?: string }
    ) {
      this.headers = init?.headers ?? {};
      this._body = init?.body;
    }
    async json() {
      return JSON.parse(this._body ?? "{}");
    }
  },
  NextResponse: {
    json: vi.fn((data, init) => {
      const cookiesSet: Record<string, { value: string; options: object }> = {};
      const res = {
        json: async () => data,
        status: init?.status ?? 200,
        data,
        _cookies: cookiesSet,
        cookies: {
          set: vi.fn((name: string, value: string, options: object) => {
            cookiesSet[name] = { value, options };
          }),
        },
      };
      return res;
    }),
  },
}));

import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";

describe("POST /api/reports/[shareToken]/verify-password (DELY-02)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEON_AUTH_COOKIE_SECRET = "test-cookie-secret-with-enough-entropy";
  });

  it("returns 200 and sets cookie when password is correct", async () => {
    vi.mocked(prisma.report.findUnique).mockResolvedValue({
      id: "r1",
      shareToken: "tok123",
      sharePasswordHash: "$2b$10$hashedpw",
    } as any);
    vi.mocked(bcrypt.compare).mockResolvedValue(true as never);

    const { POST } = await import(
      "@/app/api/r/[shareToken]/verify-password/route"
    );
    const request = {
      json: async () => ({ password: "correct-password" }),
    } as any;
    const params = Promise.resolve({ shareToken: "tok123" });
    const res = await POST(request, { params }) as any;

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toEqual({ ok: true });
    expect(res.cookies.set).toHaveBeenCalledWith(
      "rp-tok123",
      expect.stringMatching(/^v1\./),
      expect.objectContaining({ httpOnly: true, maxAge: 3600 })
    );
  });

  it("returns 401 when password is incorrect", async () => {
    vi.mocked(prisma.report.findUnique).mockResolvedValue({
      id: "r1",
      shareToken: "tok123",
      sharePasswordHash: "$2b$10$hashedpw",
    } as any);
    vi.mocked(bcrypt.compare).mockResolvedValue(false as never);

    const { POST } = await import(
      "@/app/api/r/[shareToken]/verify-password/route"
    );
    const request = {
      json: async () => ({ password: "wrong-password" }),
    } as any;
    const params = Promise.resolve({ shareToken: "tok123" });
    const res = await POST(request, { params }) as any;

    expect(res.status).toBe(401);
    const data = await res.json();
    expect(data.error).toMatch(/incorrect/i);
  });

  it("returns 404 when shareToken does not exist", async () => {
    vi.mocked(prisma.report.findUnique).mockResolvedValue(null);

    const { POST } = await import(
      "@/app/api/r/[shareToken]/verify-password/route"
    );
    const request = {
      json: async () => ({ password: "some-password" }),
    } as any;
    const params = Promise.resolve({ shareToken: "nonexistent" });
    const res = await POST(request, { params }) as any;

    expect(res.status).toBe(404);
    const data = await res.json();
    expect(data.error).toBeDefined();
  });

  it("returns 400 when password is missing from body", async () => {
    const { POST } = await import(
      "@/app/api/r/[shareToken]/verify-password/route"
    );
    const request = {
      json: async () => ({}),
    } as any;
    const params = Promise.resolve({ shareToken: "tok123" });
    const res = await POST(request, { params }) as any;

    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toBeDefined();
  });
});
