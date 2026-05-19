import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock prisma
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

import { prisma } from "@/lib/prisma";
import { createShareUnlockValue } from "@/lib/publicShareAccess";

const mockPublishedReport = {
  id: "report-1",
  title: "Relocation Report",
  status: "PUBLISHED",
  shareToken: "share-abc",
  person: { name: "Jane Doe" },
};

const mockDraftReport = {
  id: "report-2",
  title: "Draft Report",
  status: "DRAFT",
  shareToken: "share-def",
  person: { name: "John Smith" },
};

describe("GET /api/reports/[shareToken]/pdf (DELY-03, DELY-04)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.EPHEMERIS_SERVICE_URL = "http://localhost:3001";
    process.env.EPHEMERIS_API_KEY = "test-api-key";
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    process.env.NEON_AUTH_COOKIE_SECRET = "test-cookie-secret-with-enough-entropy";
  });

  it("returns 404 when shareToken does not exist", async () => {
    vi.mocked(prisma.report.findUnique).mockResolvedValue(null);

    const { GET } = await import("@/app/api/r/[shareToken]/pdf/route");
    const response = await GET(
      {} as any,
      { params: Promise.resolve({ shareToken: "nonexistent" }) }
    );

    expect(response.status).toBe(404);
  });

  it("returns 404 when report is not published (DRAFT)", async () => {
    vi.mocked(prisma.report.findUnique).mockResolvedValue(mockDraftReport as any);

    const { GET } = await import("@/app/api/r/[shareToken]/pdf/route");
    const response = await GET(
      {} as any,
      { params: Promise.resolve({ shareToken: "share-def" }) }
    );

    expect(response.status).toBe(404);
  });

  it("calls ephemeris service PDF endpoint with correct report URL", async () => {
    vi.mocked(prisma.report.findUnique).mockResolvedValue(mockPublishedReport as any);

    const fakePdf = Buffer.from("%PDF-fake");
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: async () => fakePdf.buffer,
    });
    vi.stubGlobal("fetch", fetchMock);

    const { GET } = await import("@/app/api/r/[shareToken]/pdf/route");
    await GET(
      {} as any,
      { params: Promise.resolve({ shareToken: "share-abc" }) }
    );

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3001/pdf",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          "X-API-Key": "test-api-key",
        }),
        body: expect.stringContaining("share-abc"),
      })
    );
  });

  it("sets Content-Disposition with sanitized person-report filename (DELY-06)", async () => {
    vi.mocked(prisma.report.findUnique).mockResolvedValue(mockPublishedReport as any);

    const fakePdf = Buffer.from("%PDF-fake");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: async () => fakePdf.buffer,
    }));

    const { GET } = await import("@/app/api/r/[shareToken]/pdf/route");
    const response = await GET(
      {} as any,
      { params: Promise.resolve({ shareToken: "share-abc" }) }
    );

    expect(response.status).toBe(200);
    const contentDisposition = response.headers.get("Content-Disposition");
    expect(contentDisposition).toMatch(/attachment/);
    expect(contentDisposition).toMatch(/jane-doe-relocation-report\.pdf/i);
  });

  it("returns PDF buffer from Puppeteer service", async () => {
    vi.mocked(prisma.report.findUnique).mockResolvedValue(mockPublishedReport as any);

    const fakePdf = Buffer.from("%PDF-fake");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: async () => fakePdf.buffer,
    }));

    const { GET } = await import("@/app/api/r/[shareToken]/pdf/route");
    const response = await GET(
      {} as any,
      { params: Promise.resolve({ shareToken: "share-abc" }) }
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/pdf");
  });


  it("returns 401 for password-protected reports without unlock cookie", async () => {
    vi.mocked(prisma.report.findUnique).mockResolvedValue({
      ...mockPublishedReport,
      sharePasswordHash: "$2b$10$hash",
    } as any);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const { GET } = await import("@/app/api/r/[shareToken]/pdf/route");
    const response = await GET(
      new Request("http://localhost:3000/api/r/share-abc/pdf") as any,
      { params: Promise.resolve({ shareToken: "share-abc" }) }
    );

    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects forged password unlock cookies", async () => {
    vi.mocked(prisma.report.findUnique).mockResolvedValue({
      ...mockPublishedReport,
      sharePasswordHash: "$2b$10$hash",
    } as any);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const { GET } = await import("@/app/api/r/[shareToken]/pdf/route");
    const response = await GET(
      new Request("http://localhost:3000/api/r/share-abc/pdf", {
        headers: { cookie: "rp-share-abc=1" },
      }) as any,
      { params: Promise.resolve({ shareToken: "share-abc" }) }
    );

    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("allows password-protected reports with unlock cookie", async () => {
    vi.mocked(prisma.report.findUnique).mockResolvedValue({
      ...mockPublishedReport,
      sharePasswordHash: "$2b$10$hash",
    } as any);

    const fakePdf = Buffer.from("%PDF-fake");
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: async () => fakePdf.buffer,
    });
    vi.stubGlobal("fetch", fetchMock);

    const { GET } = await import("@/app/api/r/[shareToken]/pdf/route");
    const response = await GET(
      new Request("http://localhost:3000/api/r/share-abc/pdf", {
        headers: { cookie: `rp-share-abc=${createShareUnlockValue("r", "share-abc")}` },
      }) as any,
      { params: Promise.resolve({ shareToken: "share-abc" }) }
    );

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalled();
  });

  it("returns 502 when ephemeris service returns non-ok response", async () => {
    vi.mocked(prisma.report.findUnique).mockResolvedValue(mockPublishedReport as any);

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
    }));

    const { GET } = await import("@/app/api/r/[shareToken]/pdf/route");
    const response = await GET(
      {} as any,
      { params: Promise.resolve({ shareToken: "share-abc" }) }
    );

    expect(response.status).toBe(502);
  });

  it("returns 500 when ephemeris service fetch throws", async () => {
    vi.mocked(prisma.report.findUnique).mockResolvedValue(mockPublishedReport as any);

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Network error")));

    const { GET } = await import("@/app/api/r/[shareToken]/pdf/route");
    const response = await GET(
      {} as any,
      { params: Promise.resolve({ shareToken: "share-abc" }) }
    );

    expect(response.status).toBe(500);
  });
});


describe("GET /api/w/[shareToken]/pdf password gate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.EPHEMERIS_SERVICE_URL = "http://localhost:3001";
    process.env.EPHEMERIS_API_KEY = "test-api-key";
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    process.env.NEON_AUTH_COOKIE_SECRET = "test-cookie-secret-with-enough-entropy";
  });

  it("returns 401 for password-protected writings without unlock cookie", async () => {
    vi.mocked(prisma.writing.findUnique).mockResolvedValue({
      id: "writing-1",
      title: "Protected Writing",
      status: "PUBLISHED",
      shareToken: "write-abc",
      sharePasswordHash: "$2b$10$hash",
    } as any);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const { GET } = await import("@/app/api/w/[shareToken]/pdf/route");
    const response = await GET(
      new Request("http://localhost:3000/api/w/write-abc/pdf") as any,
      { params: Promise.resolve({ shareToken: "write-abc" }) }
    );

    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
