import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// Mock prisma
vi.mock("@/lib/prisma", () => ({
  prisma: {
    person: {
      findUnique: vi.fn(),
    },
    report: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  },
}));

// Mock auth
vi.mock("@/lib/auth/server", () => ({
  auth: {
    getSession: vi.fn(),
  },
}));

import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth/server";

const mockSession = { user: { id: "user-1", email: "admin@test.com" } };

function makeRequest(
  url: string,
  method = "GET",
  body?: unknown
): NextRequest {
  return new NextRequest(url, {
    method,
    headers: { "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

describe("GET /api/reports/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns report with person name", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    const mockReport = {
      id: "report-1",
      title: "Test Report",
      contentJson: { type: "doc", content: [] },
      updatedAt: new Date("2024-01-01T00:00:00.000Z"),
      person: { id: "person-1", name: "Jane Doe" },
    };
    vi.mocked(prisma.report.findUnique).mockResolvedValue(mockReport as never);

    const { GET } = await import("@/app/api/reports/[id]/route");
    const request = makeRequest("http://localhost:3000/api/reports/report-1");
    const response = await GET(request, {
      params: Promise.resolve({ id: "report-1" }),
    });

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.person.name).toBe("Jane Doe");
    expect(data.id).toBe("report-1");
  });

  it("returns 404 if report not found", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    vi.mocked(prisma.report.findUnique).mockResolvedValue(null);

    const { GET } = await import("@/app/api/reports/[id]/route");
    const request = makeRequest("http://localhost:3000/api/reports/nonexistent");
    const response = await GET(request, {
      params: Promise.resolve({ id: "nonexistent" }),
    });

    expect(response.status).toBe(404);
  });

  it("returns 401 for unauthenticated requests", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as any);

    const { GET } = await import("@/app/api/reports/[id]/route");
    const request = makeRequest("http://localhost:3000/api/reports/report-1");
    const response = await GET(request, {
      params: Promise.resolve({ id: "report-1" }),
    });

    expect(response.status).toBe(401);
  });
});

describe("PATCH /api/reports/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("updates contentJson and returns updatedAt", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    const existingReport = { id: "report-1", title: "Old Title" };
    const updatedReport = {
      id: "report-1",
      updatedAt: new Date("2024-06-01T12:00:00.000Z"),
    };
    vi.mocked(prisma.report.findUnique).mockResolvedValue(existingReport as never);
    vi.mocked(prisma.report.update).mockResolvedValue(updatedReport as never);

    const { PATCH } = await import("@/app/api/reports/[id]/route");
    const request = makeRequest(
      "http://localhost:3000/api/reports/report-1",
      "PATCH",
      { contentJson: { type: "doc", content: [{ type: "paragraph" }] } }
    );
    const response = await PATCH(request, {
      params: Promise.resolve({ id: "report-1" }),
    });

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.updatedAt).toBe("2024-06-01T12:00:00.000Z");
    expect(data.id).toBe("report-1");
  });

  it("hashes sharePassword and stores as sharePasswordHash", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    const existingReport = { id: "report-1", title: "Report" };
    const updatedReport = {
      id: "report-1",
      updatedAt: new Date("2024-06-01T12:00:00.000Z"),
    };
    vi.mocked(prisma.report.findUnique).mockResolvedValue(existingReport as never);
    vi.mocked(prisma.report.update).mockResolvedValue(updatedReport as never);

    const { PATCH } = await import("@/app/api/reports/[id]/route");
    const request = makeRequest(
      "http://localhost:3000/api/reports/report-1",
      "PATCH",
      { sharePassword: "mysecret" }
    );
    await PATCH(request, { params: Promise.resolve({ id: "report-1" }) });

    const updateCall = vi.mocked(prisma.report.update).mock.calls[0][0];
    // Should have sharePasswordHash, not sharePassword
    expect(updateCall.data).toHaveProperty("sharePasswordHash");
    expect(updateCall.data).not.toHaveProperty("sharePassword");
    // sharePasswordHash should be in "salt:hash" format
    expect(typeof (updateCall.data as Record<string, unknown>).sharePasswordHash).toBe("string");
    expect(
      (updateCall.data as Record<string, unknown>).sharePasswordHash as string
    ).toMatch(/^\$2[ab]?\$[0-9]+\$/);
  });

  it("returns 401 for unauthenticated requests", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as any);

    const { PATCH } = await import("@/app/api/reports/[id]/route");
    const request = makeRequest(
      "http://localhost:3000/api/reports/report-1",
      "PATCH",
      { title: "New Title" }
    );
    const response = await PATCH(request, {
      params: Promise.resolve({ id: "report-1" }),
    });

    expect(response.status).toBe(401);
  });

  it("returns 404 if report not found", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    vi.mocked(prisma.report.findUnique).mockResolvedValue(null);

    const { PATCH } = await import("@/app/api/reports/[id]/route");
    const request = makeRequest(
      "http://localhost:3000/api/reports/nonexistent",
      "PATCH",
      { title: "New Title" }
    );
    const response = await PATCH(request, {
      params: Promise.resolve({ id: "nonexistent" }),
    });

    expect(response.status).toBe(404);
  });
});

describe("POST /api/reports", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates a report and returns 201", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    vi.mocked(prisma.person.findUnique).mockResolvedValue({ id: "person-1" } as never);
    const createdReport = {
      id: "new-report-1",
      personId: "person-1",
      title: "New Report",
      contentJson: { type: "doc", content: [] },
      status: "DRAFT",
      reportType: "RELOCATION",
      createdAt: new Date("2024-06-01T00:00:00.000Z"),
      updatedAt: new Date("2024-06-01T00:00:00.000Z"),
      person: { id: "person-1", name: "Jane Doe" },
    };
    vi.mocked(prisma.report.create).mockResolvedValue(createdReport as never);

    const { POST } = await import("@/app/api/reports/route");
    const request = makeRequest(
      "http://localhost:3000/api/reports",
      "POST",
      { personId: "person-1", title: "New Report", reportType: "NATAL" }
    );
    const response = await POST(request);

    expect(response.status).toBe(201);
    const data = await response.json();
    expect(data.id).toBe("new-report-1");
    expect(data.person.name).toBe("Jane Doe");
    expect(prisma.person.findUnique).toHaveBeenCalledWith({
      where: { id: "person-1", userId: "user-1" },
      select: { id: true },
    });
  });

  it("returns 404 and does not create when person belongs to another user", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    vi.mocked(prisma.person.findUnique).mockResolvedValue(null);

    const { POST } = await import("@/app/api/reports/route");
    const request = makeRequest(
      "http://localhost:3000/api/reports",
      "POST",
      { personId: "other-user-person", title: "New Report", reportType: "NATAL" }
    );
    const response = await POST(request);

    expect(response.status).toBe(404);
    expect(prisma.report.create).not.toHaveBeenCalled();
  });

  it("returns 400 for relocation reports without a location", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);

    const { POST } = await import("@/app/api/reports/route");
    const request = makeRequest(
      "http://localhost:3000/api/reports",
      "POST",
      { personId: "person-1", title: "Relocation", reportType: "RELOCATION" }
    );
    const response = await POST(request);

    expect(response.status).toBe(400);
    expect(prisma.report.create).not.toHaveBeenCalled();
  });

  it("returns 400 if personId is missing", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);

    const { POST } = await import("@/app/api/reports/route");
    const request = makeRequest(
      "http://localhost:3000/api/reports",
      "POST",
      { title: "No Person" }
    );
    const response = await POST(request);

    expect(response.status).toBe(400);
  });

  it("returns 401 for unauthenticated requests", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as any);

    const { POST } = await import("@/app/api/reports/route");
    const request = makeRequest(
      "http://localhost:3000/api/reports",
      "POST",
      { personId: "person-1", title: "New Report" }
    );
    const response = await POST(request);

    expect(response.status).toBe(401);
  });
});
