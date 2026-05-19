import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock prisma
vi.mock("@/lib/prisma", () => ({
  prisma: {
    inviteToken: {
      findUnique: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/prisma";
import {
  generateInviteToken,
  getInviteExpiry,
  validateInviteToken,
} from "@/lib/invite";

describe("generateInviteToken()", () => {
  it("returns a 64-character hex string", () => {
    const token = generateInviteToken();
    expect(token).toHaveLength(64);
    expect(token).toMatch(/^[0-9a-f]{64}$/);
  });

  it("returns different tokens on subsequent calls", () => {
    const t1 = generateInviteToken();
    const t2 = generateInviteToken();
    expect(t1).not.toEqual(t2);
  });
});

describe("getInviteExpiry()", () => {
  it("returns a Date 7 days in the future", () => {
    const before = Date.now();
    const expiry = getInviteExpiry();
    const after = Date.now();

    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    expect(expiry.getTime()).toBeGreaterThanOrEqual(before + sevenDaysMs - 1000);
    expect(expiry.getTime()).toBeLessThanOrEqual(after + sevenDaysMs + 1000);
  });
});

describe("validateInviteToken()", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns the token record when token is valid, not expired, not used", async () => {
    const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const record = {
      id: "tok-1",
      token: "abc123",
      email: "test@example.com",
      expiresAt: futureDate,
      usedAt: null,
      createdAt: new Date(),
      createdBy: "admin-1",
      waitlistEntryId: null,
    };
    vi.mocked(prisma.inviteToken.findUnique).mockResolvedValue(record as never);

    const result = await validateInviteToken("abc123");
    expect(result).toEqual(record);
  });

  it("returns null when token does not exist", async () => {
    vi.mocked(prisma.inviteToken.findUnique).mockResolvedValue(null);

    const result = await validateInviteToken("nonexistent");
    expect(result).toBeNull();
  });

  it("returns null when token is expired", async () => {
    const pastDate = new Date(Date.now() - 1000);
    const record = {
      id: "tok-2",
      token: "expired123",
      email: "test@example.com",
      expiresAt: pastDate,
      usedAt: null,
      createdAt: new Date(),
      createdBy: "admin-1",
      waitlistEntryId: null,
    };
    vi.mocked(prisma.inviteToken.findUnique).mockResolvedValue(record as never);

    const result = await validateInviteToken("expired123");
    expect(result).toBeNull();
  });

  it("returns null when token is already used (usedAt is set)", async () => {
    const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const record = {
      id: "tok-3",
      token: "used123",
      email: "test@example.com",
      expiresAt: futureDate,
      usedAt: new Date(),
      createdAt: new Date(),
      createdBy: "admin-1",
      waitlistEntryId: null,
    };
    vi.mocked(prisma.inviteToken.findUnique).mockResolvedValue(record as never);

    const result = await validateInviteToken("used123");
    expect(result).toBeNull();
  });
});
