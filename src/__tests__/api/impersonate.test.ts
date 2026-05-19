import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// Admin impersonation API tests
// Verifies ACCS-02: admin can impersonate practitioners
// Verifies ACCS-03: audit trail logging for impersonation events

// Mock prisma
vi.mock("@/lib/prisma", () => ({
  prisma: {
    activityLog: {
      create: vi.fn(),
    },
    appConfig: {
      findMany: vi.fn(),
      upsert: vi.fn(),
    },
  },
}));

// Mock Neon Auth server module
vi.mock("@/lib/auth/server", () => ({
  auth: {
    getSession: vi.fn(),
  },
  requireAdmin: vi.fn(),
}));

import { prisma } from "@/lib/prisma";
import { requireAdmin, auth } from "@/lib/auth/server";

const ADMIN_USER_ID = "admin-user-id";
const TARGET_USER_ID = "target-user-id";

const adminSession = {
  user: { id: ADMIN_USER_ID, email: "admin@test.com", role: "admin" },
};

const nonAdminSession = {
  user: { id: "regular-user-id", email: "user@test.com", role: "user" },
};

function makeRequest(url: string, method = "POST", body?: unknown): NextRequest {
  return new NextRequest(url, {
    method,
    headers: { "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

// ─── POST /api/admin/impersonate ───────────────────────────────────────────────

describe("POST /api/admin/impersonate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 403 for non-admin session", async () => {
    vi.mocked(requireAdmin).mockResolvedValue(null);

    const { POST } = await import("@/app/api/admin/impersonate/route");
    const request = makeRequest(
      "http://localhost:3000/api/admin/impersonate",
      "POST",
      { userId: TARGET_USER_ID }
    );
    const response = await POST(request);

    expect(response.status).toBe(403);
    expect(prisma.activityLog.create).not.toHaveBeenCalled();
  });

  it("creates ActivityLog with impersonate_start for admin session with reason", async () => {
    vi.mocked(requireAdmin).mockResolvedValue(adminSession as never);
    vi.mocked(prisma.activityLog.create).mockResolvedValue({} as never);

    const { POST } = await import("@/app/api/admin/impersonate/route");
    const request = makeRequest(
      "http://localhost:3000/api/admin/impersonate",
      "POST",
      { userId: TARGET_USER_ID, reason: "Support request" }
    );
    const response = await POST(request);

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.ok).toBe(true);
    expect(prisma.activityLog.create).toHaveBeenCalledWith({
      data: {
        actorId: ADMIN_USER_ID,
        action: "impersonate_start",
        targetId: TARGET_USER_ID,
        reason: "Support request",
      },
    });
  });

  it("creates ActivityLog with reason: null when no reason provided", async () => {
    vi.mocked(requireAdmin).mockResolvedValue(adminSession as never);
    vi.mocked(prisma.activityLog.create).mockResolvedValue({} as never);

    const { POST } = await import("@/app/api/admin/impersonate/route");
    const request = makeRequest(
      "http://localhost:3000/api/admin/impersonate",
      "POST",
      { userId: TARGET_USER_ID }
    );
    const response = await POST(request);

    expect(response.status).toBe(200);
    expect(prisma.activityLog.create).toHaveBeenCalledWith({
      data: {
        actorId: ADMIN_USER_ID,
        action: "impersonate_start",
        targetId: TARGET_USER_ID,
        reason: null,
      },
    });
  });

  it("returns 400 when userId is missing", async () => {
    vi.mocked(requireAdmin).mockResolvedValue(adminSession as never);

    const { POST } = await import("@/app/api/admin/impersonate/route");
    const request = makeRequest(
      "http://localhost:3000/api/admin/impersonate",
      "POST",
      {}
    );
    const response = await POST(request);

    expect(response.status).toBe(400);
    expect(prisma.activityLog.create).not.toHaveBeenCalled();
  });
});

// ─── POST /api/admin/stop-impersonate ─────────────────────────────────────────

describe("POST /api/admin/stop-impersonate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 400 when not currently impersonating", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({
      data: { user: { id: ADMIN_USER_ID }, impersonatedBy: undefined },
    } as never);

    const { POST } = await import("@/app/api/admin/stop-impersonate/route");
    const request = makeRequest("http://localhost:3000/api/admin/stop-impersonate");
    const response = await POST(request);

    expect(response.status).toBe(400);
    expect(prisma.activityLog.create).not.toHaveBeenCalled();
  });

  it("creates ActivityLog with impersonate_stop when session has impersonatedBy", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({
      data: {
        user: { id: TARGET_USER_ID },
        impersonatedBy: ADMIN_USER_ID,
      },
    } as never);
    vi.mocked(prisma.activityLog.create).mockResolvedValue({} as never);

    const { POST } = await import("@/app/api/admin/stop-impersonate/route");
    const request = makeRequest("http://localhost:3000/api/admin/stop-impersonate");
    const response = await POST(request);

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.ok).toBe(true);
    expect(prisma.activityLog.create).toHaveBeenCalledWith({
      data: {
        actorId: ADMIN_USER_ID,
        action: "impersonate_stop",
        targetId: TARGET_USER_ID,
      },
    });
  });
});

// ─── GET /api/admin/users ──────────────────────────────────────────────────────

describe("GET /api/admin/users", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 403 for non-admin session", async () => {
    vi.mocked(requireAdmin).mockResolvedValue(null);

    const { GET } = await import("@/app/api/admin/users/route");
    const request = new NextRequest("http://localhost:3000/api/admin/users");
    const response = await GET(request);

    expect(response.status).toBe(403);
  });
});

// ─── GET /api/admin/system-config ─────────────────────────────────────────────

describe("GET /api/admin/system-config", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 403 for non-admin session", async () => {
    vi.mocked(requireAdmin).mockResolvedValue(null);

    const { GET } = await import("@/app/api/admin/system-config/route");
    const request = new NextRequest("http://localhost:3000/api/admin/system-config");
    const response = await GET();
    expect(response.status).toBe(403);
  });

  it("returns config map for admin session", async () => {
    vi.mocked(requireAdmin).mockResolvedValue(adminSession as never);
    vi.mocked(prisma.appConfig.findMany).mockResolvedValue([
      { key: "maintenance_mode", value: "false", updatedAt: new Date(), updatedBy: null },
    ] as never);

    const { GET } = await import("@/app/api/admin/system-config/route");
    const request = new NextRequest("http://localhost:3000/api/admin/system-config");
    const response = await GET();

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual({ maintenance_mode: "false" });
  });
});

// ─── PUT /api/admin/system-config ─────────────────────────────────────────────

describe("PUT /api/admin/system-config", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 403 for non-admin session", async () => {
    vi.mocked(requireAdmin).mockResolvedValue(null);

    const { PUT } = await import("@/app/api/admin/system-config/route");
    const request = new NextRequest("http://localhost:3000/api/admin/system-config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ maintenance_mode: "true" }),
    });
    const response = await PUT(request);
    expect(response.status).toBe(403);
  });
});
