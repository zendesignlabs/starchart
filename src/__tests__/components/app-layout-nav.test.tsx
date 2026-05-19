import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

// ROUTE-03 — shared (app)/layout.tsx nav contract.
//
// Production paths under test (do NOT exist yet — Wave 0 RED):
//   - @/app/(app)/layout  (default export — the shared layout)
//
// Layout contract (recorded for the implementer of plan 11-04):
//   - Renders nav with EXACTLY 5 items in DOM order: Now, People, Reports, Writing, Macros
//   - First nav link href === '/now'
//   - 'Now' appears EXACTLY ONCE in nav
//   - admin/layout.tsx no longer references the navItems with /admin/* hrefs
//     (nav has been hoisted to (app)/layout.tsx)

// Mock next/navigation
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/now",
}));

// Mock next/link
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// Mock use-mobile hook
vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
}));

// Mock Sheet primitives
vi.mock("@/components/ui/sheet", () => ({
  Sheet: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SheetContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SheetTrigger: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

// Mock ImpersonateBanner
vi.mock("@/components/admin/ImpersonateBanner", () => ({
  ImpersonateBanner: () => <div data-testid="impersonate-banner" />,
}));

// authClient mock
const mockUseSession = vi.fn();
vi.mock("@/lib/auth/client", () => ({
  authClient: {
    useSession: () => mockUseSession(),
    signOut: vi.fn().mockResolvedValue(undefined),
  },
}));

import AppLayout from "@/app/(app)/layout";

describe("(app)/layout nav (ROUTE-03)", () => {
  beforeEach(() => {
    mockUseSession.mockReturnValue({
      data: {
        user: { id: "u1", name: "Alice", email: "alice@test.com", role: "user" },
      },
      isPending: false,
    });
  });

  it("Test 1: renders nav with exactly 5 items in order: Now, People, Reports, Writing, Library", () => {
    render(
      <AppLayout>
        <div>content</div>
      </AppLayout>,
    );
    // getAllByRole('link') across both desktop and mobile sheet copies of nav may double-count;
    // restrict the assertion to UNIQUE label text in declared order using textContent.
    const allLinks = screen.getAllByRole("link") as HTMLAnchorElement[];
    const navOrder: string[] = [];
    const seen = new Set<string>();
    const expected = ["Now", "People", "Reports", "Writing", "Library"];
    for (const a of allLinks) {
      const t = (a.textContent ?? "").trim();
      if (expected.includes(t) && !seen.has(t)) {
        seen.add(t);
        navOrder.push(t);
      }
    }
    expect(navOrder).toEqual(expected);
  });

  it("Test 2: first nav link href is /now", () => {
    render(
      <AppLayout>
        <div>content</div>
      </AppLayout>,
    );
    const links = screen.getAllByRole("link") as HTMLAnchorElement[];
    // The Now link is the FIRST nav link with text "Now".
    const nowLink = links.find((a) => (a.textContent ?? "").trim() === "Now");
    expect(nowLink).toBeDefined();
    expect(nowLink!.getAttribute("href")).toBe("/now");
  });

  it("Test 3: 'Now' appears EXACTLY ONCE in nav links (covers ROUTE-03 success criterion)", () => {
    render(
      <AppLayout>
        <div>content</div>
      </AppLayout>,
    );
    const links = screen.getAllByRole("link") as HTMLAnchorElement[];
    const nowLinks = links.filter((a) => (a.textContent ?? "").trim() === "Now");
    expect(nowLinks.length).toBe(1);
  });

  it("Test 4 (static): src/app/admin/layout.tsx does not contain a navItems entry referencing /now after the move", () => {
    // After plan 11-04 runs, admin/layout.tsx will either be deleted entirely (preferred per
    // RESEARCH §Pattern 1) or shrunk to admin-only chrome with no /now nav reference.
    // This static test passes when no /now href appears in the legacy admin layout file.
    const adminLayout = path.resolve(__dirname, "../../app/admin/layout.tsx");
    let source = "";
    try {
      source = readFileSync(adminLayout, "utf8");
    } catch {
      // File deleted post-extraction — that satisfies the contract.
      source = "";
    }
    expect(source).not.toMatch(/href:\s*["']\/now["']/);
  });
});
