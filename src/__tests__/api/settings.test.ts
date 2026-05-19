import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";

// Mock auth
vi.mock("@/lib/auth/server", () => ({
  auth: {
    getSession: vi.fn(),
  },
}));

// Mock prisma
vi.mock("@/lib/prisma", () => ({
  prisma: {
    account: {
      findFirst: vi.fn(),
    },
    user: {
      update: vi.fn(),
    },
    practitionerProfile: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
    },
  },
}));

import { auth } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";

const mockSession = { user: { id: "user-1" } };

const mockProfile = {
  id: "singleton",
  name: "Jane Smith",
  practiceName: "Stellar Insights",
  website: "https://stellar.example.com",
  signatureText: "With cosmic guidance,",
  defaultMapStyle: "mapbox://styles/mapbox/dark-v11",
  pdfPageSize: "A4",
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
};

function makeRequest(url: string, method = "GET", body?: unknown): NextRequest {
  return new NextRequest(url, {
    method,
    headers: { "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

describe("GET /api/settings/profile", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as never);

    const { GET } = await import("@/app/api/settings/profile/route");
    const request = makeRequest("http://localhost:3000/api/settings/profile");
    const response = await GET(request);

    expect(response.status).toBe(401);
    const data = await response.json();
    expect(data.error).toBe("Unauthorized");
  });

  it("returns null when no profile exists", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    vi.mocked(prisma.practitionerProfile.findUnique).mockResolvedValue(null);

    const { GET } = await import("@/app/api/settings/profile/route");
    const request = makeRequest("http://localhost:3000/api/settings/profile");
    const response = await GET(request);

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.profile).toBeNull();
  });

  it("returns existing profile when singleton row exists", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    vi.mocked(prisma.practitionerProfile.findUnique).mockResolvedValue(
      mockProfile as never
    );

    const { GET } = await import("@/app/api/settings/profile/route");
    const request = makeRequest("http://localhost:3000/api/settings/profile");
    const response = await GET(request);

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.profile).toBeDefined();
    expect(data.profile.id).toBe("singleton");
    expect(data.profile.name).toBe("Jane Smith");
    expect(data.profile.practiceName).toBe("Stellar Insights");
    expect(data.profile.defaultMapStyle).toBe(
      "mapbox://styles/mapbox/dark-v11"
    );
    expect(data.profile.pdfPageSize).toBe("A4");
  });
});

describe("PATCH /api/settings/profile", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as never);

    const { PATCH } = await import("@/app/api/settings/profile/route");
    const request = makeRequest(
      "http://localhost:3000/api/settings/profile",
      "PATCH",
      { name: "Jane" }
    );
    const response = await PATCH(request);

    expect(response.status).toBe(401);
    const data = await response.json();
    expect(data.error).toBe("Unauthorized");
  });

  it("upserts profile and returns updated record", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    vi.mocked(prisma.practitionerProfile.upsert).mockResolvedValue(
      mockProfile as never
    );

    const { PATCH } = await import("@/app/api/settings/profile/route");
    const request = makeRequest(
      "http://localhost:3000/api/settings/profile",
      "PATCH",
      { name: "Jane Smith", practiceName: "Stellar Insights" }
    );
    const response = await PATCH(request);

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.profile).toBeDefined();
    expect(data.profile.id).toBe("singleton");

    expect(
      vi.mocked(prisma.practitionerProfile.upsert)
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "user-1" },
        create: expect.objectContaining({ userId: "user-1" }),
      })
    );
  });

  it("profile includes defaultMapStyle and pdfPageSize fields", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    vi.mocked(prisma.practitionerProfile.upsert).mockResolvedValue(
      mockProfile as never
    );

    const { PATCH } = await import("@/app/api/settings/profile/route");
    const request = makeRequest(
      "http://localhost:3000/api/settings/profile",
      "PATCH",
      {
        defaultMapStyle: "mapbox://styles/mapbox/dark-v11",
        pdfPageSize: "A4",
      }
    );
    const response = await PATCH(request);

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.profile.defaultMapStyle).toBe(
      "mapbox://styles/mapbox/dark-v11"
    );
    expect(data.profile.pdfPageSize).toBe("A4");
  });

  // ----------------------------------------------------------------------
  // Phase 9 — RED contract for ProfileSchema zod extension (SET-01..03 + DASH-09).
  //
  // The 6 cases below pin the locked schema (RESEARCH §"Pattern 4: Settings
  // PATCH Schema Extension") so plans 09-03 (PATCH zod extend) + 09-04
  // (useDashboardPreferences hook reconciliation) flip RED→GREEN exactly when
  // the production schema lands.
  //
  // Locked CardId vocabulary: 'sky-now' | 'lunation-cycle' | 'active-aspects'
  // | 'upcoming-markers'. Locked field name: 'cardConfigs' (NOT 'cards').
  // ----------------------------------------------------------------------

  it("accepts defaultOrb (number 0-10) and persists to upsert (SET-01)", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    vi.mocked(prisma.practitionerProfile.upsert).mockResolvedValue({
      ...mockProfile,
      defaultOrb: 2.5,
    } as never);

    const { PATCH } = await import("@/app/api/settings/profile/route");
    const request = makeRequest(
      "http://localhost:3000/api/settings/profile",
      "PATCH",
      { defaultOrb: 2.5 }
    );
    const response = await PATCH(request);

    expect(response.status).toBe(200);
    expect(prisma.practitionerProfile.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: expect.objectContaining({ defaultOrb: 2.5 }),
      })
    );
  });

  it("rejects defaultOrb out of range with 400 (SET-01 zod min/max)", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);

    const { PATCH } = await import("@/app/api/settings/profile/route");
    const request = makeRequest(
      "http://localhost:3000/api/settings/profile",
      "PATCH",
      { defaultOrb: 15 }
    );
    const response = await PATCH(request);

    expect(response.status).toBe(400);
  });

  it("accepts animationTickSpeed enum value '1d' (SET-02)", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    vi.mocked(prisma.practitionerProfile.upsert).mockResolvedValue({
      ...mockProfile,
      animationTickSpeed: "1d",
    } as never);

    const { PATCH } = await import("@/app/api/settings/profile/route");
    const request = makeRequest(
      "http://localhost:3000/api/settings/profile",
      "PATCH",
      { animationTickSpeed: "1d" }
    );
    const response = await PATCH(request);

    expect(response.status).toBe(200);
  });

  it("rejects animationTickSpeed invalid value '1m' with 400 (SET-02 enum)", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);

    const { PATCH } = await import("@/app/api/settings/profile/route");
    const request = makeRequest(
      "http://localhost:3000/api/settings/profile",
      "PATCH",
      { animationTickSpeed: "1m" }
    );
    const response = await PATCH(request);

    expect(response.status).toBe(400);
  });

  it("accepts defaultMinorAspects boolean (SET-03)", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    vi.mocked(prisma.practitionerProfile.upsert).mockResolvedValue({
      ...mockProfile,
      defaultMinorAspects: true,
    } as never);

    const { PATCH } = await import("@/app/api/settings/profile/route");
    const request = makeRequest(
      "http://localhost:3000/api/settings/profile",
      "PATCH",
      { defaultMinorAspects: true }
    );
    const response = await PATCH(request);

    expect(response.status).toBe(200);
    expect(prisma.practitionerProfile.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: expect.objectContaining({ defaultMinorAspects: true }),
      })
    );
  });

  it("accepts dashboardPreferences with cardConfigs and CardId 'lunation-cycle' (DASH-09)", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    const dashboardPreferences = {
      hidden: ["sky-now"],
      cardConfigs: { "lunation-cycle": { orb: 4 } },
    };
    vi.mocked(prisma.practitionerProfile.upsert).mockResolvedValue({
      ...mockProfile,
      dashboardPreferences,
    } as never);

    const { PATCH } = await import("@/app/api/settings/profile/route");
    const request = makeRequest(
      "http://localhost:3000/api/settings/profile",
      "PATCH",
      { dashboardPreferences }
    );
    const response = await PATCH(request);

    expect(response.status).toBe(200);
    // Locks the cardConfigs key + lunation-cycle CardId vocabulary verbatim.
    expect(prisma.practitionerProfile.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: expect.objectContaining({ dashboardPreferences }),
      })
    );
  });

  it("rejects dashboardPreferences with unknown CardId 'lunation' (drives plan 09-04)", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);

    const { PATCH } = await import("@/app/api/settings/profile/route");
    const request = makeRequest(
      "http://localhost:3000/api/settings/profile",
      "PATCH",
      { dashboardPreferences: { hidden: ["lunation"] } }
    );
    const response = await PATCH(request);

    // The legacy CardId 'lunation' (without -cycle suffix) is explicitly
    // forbidden by the locked z.enum(...). This is the canonical assertion
    // that drives plan 09-04 (hook + consumer reconciliation).
    expect(response.status).toBe(400);
  });
});

describe("PATCH /api/settings/account — email change", () => {
  // BUG-006: the route has been pared down to a 501 stub that defers
  // email/password changes to Neon Auth's user-facing flows. The Settings
  // → Account UI form is still wired to this endpoint and is currently
  // orphaned. These tests pin the current stub contract; flip them back
  // when the route gains a real implementation again.
  const mockGetSession = auth.getSession as ReturnType<typeof vi.fn>;
  const mockUserUpdate = prisma.user.update as ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 501 deferring to the auth provider when authenticated (BUG-006)", async () => {
    mockGetSession.mockResolvedValue({ data: { user: { id: "user-1" } } });

    const { PATCH } = await import("@/app/api/settings/account/route");
    const request = new NextRequest("http://localhost/api/settings/account", {
      method: "PATCH",
      body: JSON.stringify({ currentPassword: "wrong-password", newEmail: "new@example.com" }),
    });

    const response = await PATCH(request);
    const body = await response.json();

    expect(response.status).toBe(501);
    expect(body.error).toMatch(/auth provider/i);
    expect(mockUserUpdate).not.toHaveBeenCalled();
  });

  it("returns 501 even with a valid-looking body (BUG-006)", async () => {
    mockGetSession.mockResolvedValue({ data: { user: { id: "user-1" } } });
    // bcrypt is no longer consulted by the stub, but we keep the import wired
    // so the test environment matches the production import graph.
    void (await bcrypt.hash("correct-password", 10));

    const { PATCH } = await import("@/app/api/settings/account/route");
    const request = new NextRequest("http://localhost/api/settings/account", {
      method: "PATCH",
      body: JSON.stringify({ currentPassword: "correct-password", newEmail: "new@example.com" }),
    });

    const response = await PATCH(request);
    const body = await response.json();

    expect(response.status).toBe(501);
    expect(body.error).toMatch(/auth provider/i);
    expect(mockUserUpdate).not.toHaveBeenCalled();
  });

  it("returns 401 when unauthenticated", async () => {
    mockGetSession.mockResolvedValue({ data: null });

    const { PATCH } = await import("@/app/api/settings/account/route");
    const request = new NextRequest("http://localhost/api/settings/account", {
      method: "PATCH",
      body: JSON.stringify({ currentPassword: "password", newEmail: "new@example.com" }),
    });

    const response = await PATCH(request);
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error).toBe("Unauthorized");
  });
});
