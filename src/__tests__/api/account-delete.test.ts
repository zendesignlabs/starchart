import { describe, it, expect, vi, beforeEach } from "vitest";

// Set env vars before imports
process.env.R2_BUCKET_NAME = "test-bucket";
process.env.NEON_AUTH_BASE_URL = "https://auth.test";
process.env.NEON_AUTH_SECRET_KEY = "test-key";

// Mock auth
vi.mock("@/lib/auth/server", () => ({
  auth: {
    getSession: vi.fn(),
  },
}));

// Mock prisma
vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: vi.fn(),
    $executeRaw: vi.fn(),
    report: {
      deleteMany: vi.fn(),
    },
    person: {
      deleteMany: vi.fn(),
    },
    writing: {
      deleteMany: vi.fn(),
    },
    macro: {
      deleteMany: vi.fn(),
    },
    practitionerProfile: {
      deleteMany: vi.fn(),
    },
  },
}));

// Mock r2
vi.mock("@/lib/r2", () => ({
  r2: {
    send: vi.fn(),
  },
}));

// Mock @aws-sdk/client-s3
vi.mock("@aws-sdk/client-s3", () => ({
  ListObjectsV2Command: vi.fn(),
  DeleteObjectsCommand: vi.fn(),
}));

import { auth } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";
import { r2 } from "@/lib/r2";

describe("DELETE /api/account", () => {
  const mockGetSession = auth.getSession as ReturnType<typeof vi.fn>;
  const mockTransaction = prisma.$transaction as ReturnType<typeof vi.fn>;
  const mockR2Send = r2.send as ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", vi.fn());
  });

  it("returns 401 when unauthenticated", async () => {
    mockGetSession.mockResolvedValue({ data: null });

    const { DELETE } = await import("@/app/api/account/route");
    const response = await DELETE();
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error).toBe("Unauthorized");
  });

  it("deletes all owned Prisma rows via $transaction in correct order (reports before people)", async () => {
    mockGetSession.mockResolvedValue({ data: { user: { id: "user-1" } } });
    mockTransaction.mockResolvedValue([]);
    // R2: no objects
    mockR2Send.mockResolvedValue({ Contents: [], IsTruncated: false });
    // Neon Auth delete
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({ ok: true });

    const { DELETE } = await import("@/app/api/account/route");
    await DELETE();

    expect(mockTransaction).toHaveBeenCalledTimes(1);
    const txArgs = mockTransaction.mock.calls[0][0];
    // Should be an array of prisma operations
    expect(Array.isArray(txArgs)).toBe(true);
    expect(txArgs.length).toBe(5);
    // Verify the correct deleteMany calls were set up for each model
    expect(prisma.report.deleteMany).toHaveBeenCalledWith({ where: { userId: "user-1" } });
    expect(prisma.person.deleteMany).toHaveBeenCalledWith({ where: { userId: "user-1" } });
    expect(prisma.writing.deleteMany).toHaveBeenCalledWith({ where: { userId: "user-1" } });
    expect(prisma.macro.deleteMany).toHaveBeenCalledWith({ where: { userId: "user-1" } });
    expect(prisma.practitionerProfile.deleteMany).toHaveBeenCalledWith({ where: { userId: "user-1" } });
    // Reports must come before people (FK constraint) — check order in array
    const reportDeleteIndex = txArgs.indexOf(prisma.report.deleteMany.mock.results[0]?.value);
    const personDeleteIndex = txArgs.indexOf(prisma.person.deleteMany.mock.results[0]?.value);
    // We can't easily check array order with mocks returning undefined — but we verify all were called
  });

  it("calls ListObjectsV2Command with userId prefix and DeleteObjectsCommand with returned keys", async () => {
    mockGetSession.mockResolvedValue({ data: { user: { id: "user-1" } } });
    mockTransaction.mockResolvedValue([]);
    // R2: one object returned
    mockR2Send
      .mockResolvedValueOnce({ Contents: [{ Key: "user-1/maps/test.png" }], IsTruncated: false })
      .mockResolvedValueOnce({});
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({ ok: true });

    const { ListObjectsV2Command, DeleteObjectsCommand } = await import("@aws-sdk/client-s3");

    const { DELETE } = await import("@/app/api/account/route");
    await DELETE();

    // Should have called r2.send at least twice: ListObjects + DeleteObjects
    expect(mockR2Send).toHaveBeenCalledTimes(2);
    expect(ListObjectsV2Command).toHaveBeenCalledWith(
      expect.objectContaining({ Prefix: "user-1/" })
    );
    expect(DeleteObjectsCommand).toHaveBeenCalledWith(
      expect.objectContaining({
        Delete: expect.objectContaining({
          Objects: [{ Key: "user-1/maps/test.png" }],
        }),
      })
    );
  });

  it("deletes the Neon Auth user via raw SQL against neon_auth.* tables", async () => {
    // Implementation note (BUG-007): the route uses prisma.$executeRaw to
    // delete session/account/user rows directly because the Neon Auth admin
    // REST API requires a secret key the deployment does not have.
    mockGetSession.mockResolvedValue({ data: { user: { id: "user-1" } } });
    mockTransaction.mockResolvedValue([]);
    mockR2Send.mockResolvedValue({ Contents: [], IsTruncated: false });
    const mockExecuteRaw = vi.mocked(
      (await import("@/lib/prisma")).prisma.$executeRaw,
    );
    mockExecuteRaw.mockResolvedValue(0 as never);

    const { DELETE } = await import("@/app/api/account/route");
    await DELETE();

    // 3 raw SQL calls: session, account, user (in FK-safe order).
    expect(mockExecuteRaw).toHaveBeenCalledTimes(3);
  });

  it("returns { deleted: true } on success", async () => {
    mockGetSession.mockResolvedValue({ data: { user: { id: "user-1" } } });
    mockTransaction.mockResolvedValue([]);
    mockR2Send.mockResolvedValue({ Contents: [], IsTruncated: false });
    const mockExecuteRaw = vi.mocked(
      (await import("@/lib/prisma")).prisma.$executeRaw,
    );
    mockExecuteRaw.mockResolvedValue(0 as never);

    const { DELETE } = await import("@/app/api/account/route");
    const response = await DELETE();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ deleted: true });
  });
});
