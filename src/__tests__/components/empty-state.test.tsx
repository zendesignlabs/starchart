import { render, screen } from "@testing-library/react";
import { vi, describe, it, expect, beforeEach } from "vitest";

// Mock next/navigation — include redirect so pages that call redirect("/login")
// on no-session still resolve (we set a session via the auth mock below).
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/admin/people",
  redirect: vi.fn(() => {
    throw new Error("redirect called unexpectedly");
  }),
}));

// Mock next/link
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode; [key: string]: unknown }) => (
    <a href={href} {...props}>{children}</a>
  ),
}));

// Mock PersonTable, MacroTable, WritingTable, ReportTable (complex client components)
vi.mock("@/components/people/PersonTable", () => ({
  default: () => <div data-testid="person-table">Person Table</div>,
}));

vi.mock("@/components/macros/MacroTable", () => ({
  default: () => <div data-testid="macro-table">Macro Table</div>,
}));

vi.mock("@/components/writings/WritingTable", () => ({
  default: () => <div data-testid="writing-table">Writing Table</div>,
}));

vi.mock("@/components/reports/ReportTable", () => ({
  default: () => <div data-testid="report-table">Report Table</div>,
}));

vi.mock("@/components/writings/NewWritingButton", () => ({
  default: () => <button>New Writing</button>,
}));

// Mock auth — pages call auth.getSession() before prisma queries.
vi.mock("@/lib/auth/server", () => ({
  auth: {
    getSession: vi.fn().mockResolvedValue({
      data: { user: { id: "u1", role: "user" } },
    }),
  },
}));

// Mock prisma — controlled via mockResolvedValue per test
const mockPersonFindMany = vi.fn();
const mockMacroFindMany = vi.fn();
const mockWritingFindMany = vi.fn();
const mockReportFindMany = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    person: {
      findMany: (...args: unknown[]) => mockPersonFindMany(...args),
    },
    macro: {
      findMany: (...args: unknown[]) => mockMacroFindMany(...args),
    },
    writing: {
      findMany: (...args: unknown[]) => mockWritingFindMany(...args),
    },
    report: {
      findMany: (...args: unknown[]) => mockReportFindMany(...args),
    },
  },
}));

// Helper to render async server components
async function renderServerComponent(componentFn: () => Promise<React.ReactElement>) {
  const element = await componentFn();
  render(element);
}

describe("Empty states", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("People page", () => {
    it("renders empty state when prisma returns empty array", async () => {
      mockPersonFindMany.mockResolvedValue([]);

      const { default: PeoplePage } = await import("@/app/(app)/admin/people/page");
      await renderServerComponent(PeoplePage);

      expect(screen.getByText(/No people yet/i)).toBeInTheDocument();
      expect(screen.getByText(/Add your first/i)).toBeInTheDocument();
    });

    it("renders PersonTable when prisma returns items", async () => {
      mockPersonFindMany.mockResolvedValue([
        {
          id: "p1",
          userId: "u1",
          name: "Alice",
          birthDatetime: new Date("1990-01-01"),
          birthTimezone: "UTC",
          birthLat: 0,
          birthLng: 0,
          birthPlace: "London",
          notes: null,
          chartData: null,
          paranData: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          _count: { reports: 0 },
        },
      ]);

      const { default: PeoplePage } = await import("@/app/(app)/admin/people/page");
      await renderServerComponent(PeoplePage);

      expect(screen.getByTestId("person-table")).toBeInTheDocument();
      expect(screen.queryByText(/No people yet/i)).not.toBeInTheDocument();
    });
  });

  describe("Macros page", () => {
    it("renders empty state when macros array is empty", async () => {
      mockMacroFindMany.mockResolvedValue([]);

      const { default: MacrosPage } = await import("@/app/(app)/admin/macros/page");
      await renderServerComponent(MacrosPage);

      // Library is the user-facing name for macros (per Decisions Log 2026-05-10).
      expect(screen.getByText(/Your Library is empty/i)).toBeInTheDocument();
      expect(screen.getByText(/Start building your Library/i)).toBeInTheDocument();
    });

    it("renders MacroTable when macros exist", async () => {
      mockMacroFindMany.mockResolvedValue([
        {
          id: "m1",
          userId: "u1",
          category: "General",
          triggerKey: "test",
          title: "Test Macro",
          contentJson: {},
          layout: "SINGLE",
          images: [],
          tags: {},
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]);

      const { default: MacrosPage } = await import("@/app/(app)/admin/macros/page");
      await renderServerComponent(MacrosPage);

      expect(screen.getByTestId("macro-table")).toBeInTheDocument();
      expect(screen.queryByText(/No macros yet/i)).not.toBeInTheDocument();
    });
  });

  describe("Writings page", () => {
    it("renders empty state when writings array is empty", async () => {
      mockWritingFindMany.mockResolvedValue([]);

      const { default: WritingsPage } = await import("@/app/(app)/admin/writings/page");
      await renderServerComponent(WritingsPage);

      expect(screen.getByText(/No writings yet/i)).toBeInTheDocument();
      expect(screen.getByText(/Add your first/i)).toBeInTheDocument();
    });

    it("renders WritingTable when writings exist", async () => {
      mockWritingFindMany.mockResolvedValue([
        {
          id: "w1",
          userId: "u1",
          title: "Test Writing",
          contentJson: {},
          chartContextsJson: [],
          status: "DRAFT",
          shareToken: null,
          sharePasswordHash: null,
          publishedContentJson: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]);

      const { default: WritingsPage } = await import("@/app/(app)/admin/writings/page");
      await renderServerComponent(WritingsPage);

      expect(screen.getByTestId("writing-table")).toBeInTheDocument();
      expect(screen.queryByText(/No writings yet/i)).not.toBeInTheDocument();
    });
  });

  describe("Reports page", () => {
    it("renders empty state when reports array is empty", async () => {
      mockReportFindMany.mockResolvedValue([]);

      const { default: ReportsPage } = await import("@/app/(app)/admin/reports/page");
      await renderServerComponent(ReportsPage);

      expect(screen.getByText(/No reports yet/i)).toBeInTheDocument();
    });

    it("renders ReportTable when reports exist", async () => {
      mockReportFindMany.mockResolvedValue([
        {
          id: "r1",
          personId: "p1",
          userId: "u1",
          title: "Test Report",
          contentJson: {},
          status: "DRAFT",
          reportType: "RELOCATION",
          locationName: "London",
          locationLat: 51.5,
          locationLng: -0.1,
          reportContext: null,
          shareToken: null,
          sharePasswordHash: null,
          publishedContentJson: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          person: { id: "p1", name: "Alice" },
        },
      ]);

      const { default: ReportsPage } = await import("@/app/(app)/admin/reports/page");
      await renderServerComponent(ReportsPage);

      expect(screen.getByTestId("report-table")).toBeInTheDocument();
      expect(screen.queryByText(/No reports yet/i)).not.toBeInTheDocument();
    });
  });
});
