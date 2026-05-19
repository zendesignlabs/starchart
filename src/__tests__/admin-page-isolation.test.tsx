import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

vi.mock("@/lib/auth/server", () => ({
  auth: {
    getSession: vi.fn(),
  },
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    person: { findUnique: vi.fn() },
    report: { findUnique: vi.fn() },
    writing: { findUnique: vi.fn() },
    practitionerProfile: { findUnique: vi.fn() },
  },
}));

vi.mock("@/components/editor/Editor", () => ({
  Editor: vi.fn(() => null),
}));

vi.mock("@/app/(app)/admin/people/[id]/PersonDetailClient", () => ({
  default: vi.fn(() => null),
}));

import { auth } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";

const USER_B_ID = "user-b-test-id";
const sessionB = { data: { user: { id: USER_B_ID, email: "b@example.com" } } };

describe("Admin SSR detail page tenant isolation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth.getSession).mockResolvedValue(sessionB as never);
  });

  it("scopes person detail fetches to the current user", async () => {
    vi.mocked(prisma.person.findUnique).mockResolvedValue(null);

    const { default: PersonDetailPage } = await import("@/app/(app)/admin/people/[id]/page");

    await expect(
      PersonDetailPage({ params: Promise.resolve({ id: "person-a-1" }) })
    ).rejects.toThrow("NEXT_NOT_FOUND");

    expect(prisma.person.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "person-a-1", userId: USER_B_ID },
      })
    );
  });

  it("scopes report editor fetches to the current user", async () => {
    vi.mocked(prisma.report.findUnique).mockResolvedValue(null);

    const { default: ReportPage } = await import("@/app/(app)/admin/reports/[id]/page");

    await expect(
      ReportPage({ params: Promise.resolve({ id: "report-a-1" }) })
    ).rejects.toThrow("NEXT_NOT_FOUND");

    expect(prisma.report.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "report-a-1", userId: USER_B_ID },
      })
    );
  });

  it("scopes writing editor fetches to the current user", async () => {
    vi.mocked(prisma.writing.findUnique).mockResolvedValue(null);

    const { default: WritingPage } = await import("@/app/(app)/admin/writings/[id]/page");

    await expect(
      WritingPage({ params: Promise.resolve({ id: "writing-a-1" }) })
    ).rejects.toThrow("NEXT_NOT_FOUND");

    expect(prisma.writing.findUnique).toHaveBeenCalledWith({
      where: { id: "writing-a-1", userId: USER_B_ID },
    });
  });

  it("redirects unauthenticated users before fetching detail records", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as never);

    const { default: ReportPage } = await import("@/app/(app)/admin/reports/[id]/page");

    await expect(
      ReportPage({ params: Promise.resolve({ id: "report-a-1" }) })
    ).rejects.toThrow("NEXT_REDIRECT:/login");

    expect(prisma.report.findUnique).not.toHaveBeenCalled();
  });
});
