import { render, screen } from "@testing-library/react";
import { vi, describe, it, expect, beforeEach, afterEach } from "vitest";

// Mock next/navigation
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/admin/people",
}));

// Mock use-mobile hook
vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
}));

// Mock next/link
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode; [key: string]: unknown }) => (
    <a href={href} {...props}>{children}</a>
  ),
}));

// Mock Sheet components
vi.mock("@/components/ui/sheet", () => ({
  Sheet: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SheetContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SheetTrigger: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

// Mock ImpersonateBanner
vi.mock("@/components/admin/ImpersonateBanner", () => ({
  ImpersonateBanner: ({ targetUserName }: { impersonatedBy: string; targetUserName: string }) => (
    <div data-testid="impersonate-banner">Viewing as {targetUserName}</div>
  ),
}));

// authClient mock — controlled via mockReturnValue
const mockUseSession = vi.fn();
vi.mock("@/lib/auth/client", () => ({
  authClient: {
    useSession: () => mockUseSession(),
    signOut: vi.fn().mockResolvedValue(undefined),
  },
}));

// Layout extracted to shared (app) route group in plan 11-04 — describe label
// retained because the chrome under test (UserInfoBlock, ImpersonateBanner,
// admin role-gated dropdown) is identical to the pre-extraction admin layout.
import AdminLayout from "@/app/(app)/layout";

// AdminLayout fetches session via `/api/auth/get-session` (and profile via
// `/api/settings/profile`) on mount. Build a fetch stub that returns a session
// for the first endpoint and 404 for the profile endpoint. The session arrives
// after the initial render, so all assertions must be `findByText` (async).
function stubFetch(session: unknown) {
  const fetchMock = vi.fn((url: string | URL) => {
    const u = String(url);
    if (u.includes("/api/auth/get-session")) {
      return Promise.resolve({
        ok: true,
        json: async () => session,
      } as Response);
    }
    if (u.includes("/api/settings/profile")) {
      return Promise.resolve({
        ok: true,
        json: async () => ({ profile: null }),
      } as Response);
    }
    return Promise.resolve({ ok: true, json: async () => ({}) } as Response);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("AdminLayout - workspace identity", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders user name from session", async () => {
    stubFetch({
      user: { id: "u1", name: "Alice Practitioner", email: "alice@test.com", role: "user" },
    });

    render(<AdminLayout><div>content</div></AdminLayout>);

    expect(await screen.findByText("Alice Practitioner")).toBeInTheDocument();
  });

  it("renders initials avatar from first letter of name", async () => {
    stubFetch({
      user: { id: "u1", name: "Alice Practitioner", email: "alice@test.com", role: "user" },
    });

    render(<AdminLayout><div>content</div></AdminLayout>);

    expect(await screen.findByText("A")).toBeInTheDocument();
  });

  it("shows admin nav items when session.user.role is admin", async () => {
    stubFetch({
      user: { id: "u1", name: "Admin User", email: "admin@test.com", role: "admin" },
    });

    render(<AdminLayout><div>content</div></AdminLayout>);

    // Admin nav items live in the user-info dropdown — opening the menu
    // requires clicking the user button. After hydration, click and assert.
    const userButton = await screen.findByText("Admin User");
    userButton.click();

    expect(await screen.findByText("Users")).toBeInTheDocument();
    expect(screen.getByText("Invites")).toBeInTheDocument();
    expect(screen.getByText("Activity")).toBeInTheDocument();
    expect(screen.getByText("System")).toBeInTheDocument();
  });

  it("hides admin nav items when session.user.role is user", async () => {
    stubFetch({
      user: { id: "u1", name: "Regular User", email: "user@test.com", role: "user" },
    });

    render(<AdminLayout><div>content</div></AdminLayout>);

    const userButton = await screen.findByText("Regular User");
    userButton.click();

    expect(screen.queryByText("Invites")).not.toBeInTheDocument();
    expect(screen.queryByText("Activity")).not.toBeInTheDocument();
    expect(screen.queryByText("System")).not.toBeInTheDocument();
  });

  it("renders ImpersonateBanner when session.impersonatedBy is set", async () => {
    stubFetch({
      user: { id: "u2", name: "Target User", email: "target@test.com", role: "user" },
      impersonatedBy: "admin-id-123",
    });

    render(<AdminLayout><div>content</div></AdminLayout>);

    expect(await screen.findByTestId("impersonate-banner")).toBeInTheDocument();
    expect(screen.getByText(/Viewing as Target User/)).toBeInTheDocument();
  });

  it("does not render ImpersonateBanner when session.impersonatedBy is not set", async () => {
    stubFetch({
      user: { id: "u1", name: "Alice Practitioner", email: "alice@test.com", role: "user" },
    });

    render(<AdminLayout><div>content</div></AdminLayout>);

    // Wait for session to hydrate (name appears) before asserting absence.
    await screen.findByText("Alice Practitioner");
    expect(screen.queryByTestId("impersonate-banner")).not.toBeInTheDocument();
  });
});
