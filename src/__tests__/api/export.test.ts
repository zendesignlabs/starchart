import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// Mock auth
vi.mock("@/lib/auth/server", () => ({
  auth: {
    getSession: vi.fn(),
  },
}));

// Mock prisma
vi.mock("@/lib/prisma", () => ({
  prisma: {
    person: {
      findMany: vi.fn(),
    },
    report: {
      findMany: vi.fn(),
    },
    writing: {
      findMany: vi.fn(),
    },
    macro: {
      findMany: vi.fn(),
    },
    practitionerProfile: {
      findUnique: vi.fn(),
    },
  },
}));

import { auth } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";
import type { PrismaClient } from "@prisma/client";

describe("GET /api/export", () => {
  const mockGetSession = auth.getSession as ReturnType<typeof vi.fn>;
  const mockPersonFindMany = prisma.person.findMany as ReturnType<typeof vi.fn>;
  const mockReportFindMany = prisma.report.findMany as ReturnType<typeof vi.fn>;
  const mockWritingFindMany = (prisma as any).writing.findMany as ReturnType<typeof vi.fn>;
  const mockMacroFindMany = prisma.macro.findMany as ReturnType<typeof vi.fn>;
  const mockProfileFindUnique = (prisma as any).practitionerProfile.findUnique as ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns JSON with people, reports, writings, and macros keys", async () => {
    // Arrange
    mockGetSession.mockResolvedValue({ data: { user: { id: "user-1" } } });
    mockPersonFindMany.mockResolvedValue([{ id: "p-1", name: "Alice" }]);
    mockReportFindMany.mockResolvedValue([{ id: "r-1", title: "Report 1" }]);
    mockWritingFindMany.mockResolvedValue([{ id: "w-1", title: "Writing 1" }]);
    mockMacroFindMany.mockResolvedValue([{ id: "m-1", title: "Macro 1" }]);

    const { GET } = await import("@/app/api/export/route");
    const request = new NextRequest("http://localhost/api/export");

    // Act
    const response = await GET(request);
    const text = await response.text();
    const body = JSON.parse(text);

    // Assert
    expect(response.status).toBe(200);
    expect(body).toHaveProperty("people");
    expect(body).toHaveProperty("reports");
    expect(body).toHaveProperty("writings");
    expect(body).toHaveProperty("macros");
    expect(body).toHaveProperty("exportedAt");
    expect(body.people).toEqual([{ id: "p-1", name: "Alice" }]);
    expect(body.reports).toEqual([{ id: "r-1", title: "Report 1" }]);
    expect(body.writings).toEqual([{ id: "w-1", title: "Writing 1" }]);
    expect(body.macros).toEqual([{ id: "m-1", title: "Macro 1" }]);
  });

  it("Content-Disposition header is attachment with .json filename", async () => {
    // Arrange
    mockGetSession.mockResolvedValue({ data: { user: { id: "user-1" } } });
    mockPersonFindMany.mockResolvedValue([]);
    mockReportFindMany.mockResolvedValue([]);
    mockWritingFindMany.mockResolvedValue([]);
    mockMacroFindMany.mockResolvedValue([]);

    const { GET } = await import("@/app/api/export/route");
    const request = new NextRequest("http://localhost/api/export");

    // Act
    const response = await GET(request);
    const contentDisposition = response.headers.get("Content-Disposition");
    const contentType = response.headers.get("Content-Type");

    // Assert
    expect(contentType).toBe("application/json");
    expect(contentDisposition).toMatch(/^attachment; filename="starchart-export-\d{4}-\d{2}-\d{2}\.json"$/);
  });

  it("returns 401 when unauthenticated", async () => {
    // Arrange: no session
    mockGetSession.mockResolvedValue({ data: null });

    const { GET } = await import("@/app/api/export/route");
    const request = new NextRequest("http://localhost/api/export");

    // Act
    const response = await GET(request);
    const body = await response.json();

    // Assert
    expect(response.status).toBe(401);
    expect(body.error).toBe("Unauthorized");
  });

  it("includes practitionerProfile in full export", async () => {
    // Arrange
    mockGetSession.mockResolvedValue({ data: { user: { id: "user-1" } } });
    mockPersonFindMany.mockResolvedValue([]);
    mockReportFindMany.mockResolvedValue([]);
    mockWritingFindMany.mockResolvedValue([]);
    mockMacroFindMany.mockResolvedValue([]);
    mockProfileFindUnique.mockResolvedValue({ id: "pp-1", name: "Test Practitioner", userId: "user-1" });

    const { GET } = await import("@/app/api/export/route");
    const request = new NextRequest("http://localhost/api/export");

    // Act
    const response = await GET(request);
    const text = await response.text();
    const body = JSON.parse(text);

    // Assert
    expect(response.status).toBe(200);
    expect(body).toHaveProperty("profile");
    expect(body.profile).toEqual({ id: "pp-1", name: "Test Practitioner", userId: "user-1" });
  });

  it("exports profile only with ?type=profile", async () => {
    // Arrange
    mockGetSession.mockResolvedValue({ data: { user: { id: "user-1" } } });
    mockProfileFindUnique.mockResolvedValue({ id: "pp-1", name: "Test Practitioner", userId: "user-1" });

    const { GET } = await import("@/app/api/export/route");
    const request = new NextRequest("http://localhost/api/export?type=profile");

    // Act
    const response = await GET(request);
    const text = await response.text();
    const body = JSON.parse(text);

    // Assert
    expect(response.status).toBe(200);
    expect(body).toHaveProperty("profile");
    expect(body).toHaveProperty("exportedAt");
    expect(body).not.toHaveProperty("people");
    expect(body).not.toHaveProperty("reports");
    expect(body).not.toHaveProperty("writings");
    expect(body).not.toHaveProperty("macros");
  });
});
