import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// Unit tests for invite token API routes
// GET /api/invite?token=X — validate token (unauthenticated)
// POST /api/invite — admin creates invite token
// DELETE /api/invite/[id] — admin revokes invite token

// Mock @/lib/auth/server
vi.mock("@/lib/auth/server", () => ({
  auth: {
    getSession: vi.fn(),
  },
  requireAdmin: vi.fn(),
}));

// Mock @/lib/prisma
vi.mock("@/lib/prisma", () => ({
  prisma: {
    inviteToken: {
      create: vi.fn(),
      delete: vi.fn(),
    },
    activityLog: {
      create: vi.fn(),
    },
  },
}));

// Mock @/lib/invite
vi.mock("@/lib/invite", () => ({
  generateInviteToken: vi.fn(),
  getInviteExpiry: vi.fn(),
  validateInviteToken: vi.fn(),
}));

import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/server";
import { generateInviteToken, getInviteExpiry, validateInviteToken } from "@/lib/invite";

const ADMIN_SESSION = {
  user: { id: "admin-user-id", email: "admin@test.com" },
};

function makeRequest(url: string, method = "GET", body?: unknown): NextRequest {
  return new NextRequest(url, {
    method,
    headers: { "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

// ─── GET /api/invite?token=X ──────────────────────────────────────────────────

describe("GET /api/invite — token validation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 400 when token param is missing", async () => {
    const { GET } = await import("@/app/api/invite/route");
    const req = makeRequest("http://localhost:3000/api/invite");
    const res = await GET(req);
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toBeDefined();
  });

  it("returns { valid: true, email } for a valid token", async () => {
    vi.mocked(validateInviteToken).mockResolvedValue({
      id: "invite-1",
      token: "valid-token-abc",
      email: "user@example.com",
      waitlistEntryId: null,
      expiresAt: new Date(Date.now() + 86400000),
      usedAt: null,
      createdAt: new Date(),
      createdBy: "admin-user-id",
    });

    const { GET } = await import("@/app/api/invite/route");
    const req = makeRequest("http://localhost:3000/api/invite?token=valid-token-abc");
    const res = await GET(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.valid).toBe(true);
    expect(data.email).toBe("user@example.com");
  });

  it("returns { valid: false } for an expired token", async () => {
    vi.mocked(validateInviteToken).mockResolvedValue(null);

    const { GET } = await import("@/app/api/invite/route");
    const req = makeRequest("http://localhost:3000/api/invite?token=expired-token");
    const res = await GET(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.valid).toBe(false);
  });

  it("returns { valid: false } for a used token", async () => {
    vi.mocked(validateInviteToken).mockResolvedValue(null);

    const { GET } = await import("@/app/api/invite/route");
    const req = makeRequest("http://localhost:3000/api/invite?token=used-token");
    const res = await GET(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.valid).toBe(false);
  });

  it("returns { valid: false } for a nonexistent token", async () => {
    vi.mocked(validateInviteToken).mockResolvedValue(null);

    const { GET } = await import("@/app/api/invite/route");
    const req = makeRequest("http://localhost:3000/api/invite?token=nonexistent");
    const res = await GET(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.valid).toBe(false);
  });
});

// ─── POST /api/invite — admin creates invite ──────────────────────────────────

describe("POST /api/invite — admin creates invite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 403 for non-admin session", async () => {
    vi.mocked(requireAdmin).mockResolvedValue(null);

    const { POST } = await import("@/app/api/invite/route");
    const req = makeRequest(
      "http://localhost:3000/api/invite",
      "POST",
      { email: "user@example.com" }
    );
    const res = await POST(req);
    expect(res.status).toBe(403);
  });

  it("returns 201 with invite data for admin session", async () => {
    vi.mocked(requireAdmin).mockResolvedValue(ADMIN_SESSION as never);
    vi.mocked(generateInviteToken).mockReturnValue("generated-token-xyz");
    vi.mocked(getInviteExpiry).mockReturnValue(new Date("2026-04-03T00:00:00Z"));
    vi.mocked(prisma.inviteToken.create).mockResolvedValue({
      id: "invite-new-1",
      token: "generated-token-xyz",
      email: "user@example.com",
      waitlistEntryId: null,
      expiresAt: new Date("2026-04-03T00:00:00Z"),
      usedAt: null,
      createdAt: new Date(),
      createdBy: "admin-user-id",
    });

    const { POST } = await import("@/app/api/invite/route");
    const req = makeRequest(
      "http://localhost:3000/api/invite",
      "POST",
      { email: "user@example.com" }
    );
    const res = await POST(req);
    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.token).toBe("generated-token-xyz");
    expect(data.email).toBe("user@example.com");
  });

  it("creates invite with waitlistEntryId when provided", async () => {
    vi.mocked(requireAdmin).mockResolvedValue(ADMIN_SESSION as never);
    vi.mocked(generateInviteToken).mockReturnValue("token-abc");
    vi.mocked(getInviteExpiry).mockReturnValue(new Date("2026-04-03T00:00:00Z"));
    vi.mocked(prisma.inviteToken.create).mockResolvedValue({
      id: "invite-new-2",
      token: "token-abc",
      email: "waitlist@example.com",
      waitlistEntryId: "waitlist-entry-1",
      expiresAt: new Date("2026-04-03T00:00:00Z"),
      usedAt: null,
      createdAt: new Date(),
      createdBy: "admin-user-id",
    });

    const { POST } = await import("@/app/api/invite/route");
    const req = makeRequest(
      "http://localhost:3000/api/invite",
      "POST",
      { email: "waitlist@example.com", waitlistEntryId: "waitlist-entry-1" }
    );
    const res = await POST(req);
    expect(res.status).toBe(201);
    expect(prisma.inviteToken.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ waitlistEntryId: "waitlist-entry-1" }),
      })
    );
  });
});

// ─── DELETE /api/invite/[id] — admin revokes invite ──────────────────────────

describe("DELETE /api/invite/[id] — admin revokes invite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 403 for non-admin session", async () => {
    vi.mocked(requireAdmin).mockResolvedValue(null);

    const { DELETE } = await import("@/app/api/invite/[id]/route");
    const req = makeRequest("http://localhost:3000/api/invite/invite-1", "DELETE");
    const res = await DELETE(req, { params: Promise.resolve({ id: "invite-1" }) });
    expect(res.status).toBe(403);
  });

  it("returns 200 and deletes invite for admin session", async () => {
    vi.mocked(requireAdmin).mockResolvedValue(ADMIN_SESSION as never);
    vi.mocked(prisma.inviteToken.delete).mockResolvedValue({
      id: "invite-1",
      token: "some-token",
      email: "user@example.com",
      waitlistEntryId: null,
      expiresAt: new Date(),
      usedAt: null,
      createdAt: new Date(),
      createdBy: "admin-user-id",
    });
    vi.mocked(prisma.activityLog.create).mockResolvedValue({
      id: "log-1",
      actorId: "admin-user-id",
      action: "invite_revoked",
      targetId: "invite-1",
      reason: null,
      metadata: {},
      createdAt: new Date(),
    });

    const { DELETE } = await import("@/app/api/invite/[id]/route");
    const req = makeRequest("http://localhost:3000/api/invite/invite-1", "DELETE");
    const res = await DELETE(req, { params: Promise.resolve({ id: "invite-1" }) });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(prisma.inviteToken.delete).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "invite-1" } })
    );
    expect(prisma.activityLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: "invite_revoked", targetId: "invite-1" }),
      })
    );
  });
});
