import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock prisma
vi.mock("@/lib/prisma", () => ({
  prisma: {
    person: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  },
}));

// Mock Neon Auth server session
vi.mock("@/lib/auth/server", () => ({
  auth: {
    getSession: vi.fn(),
  },
}));

// Mock next/server
vi.mock("next/server", () => ({
  NextResponse: {
    json: vi.fn((data, init) => ({
      json: async () => data,
      status: init?.status ?? 200,
      data,
    })),
  },
}));

import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth/server";
import { NextResponse } from "next/server";

const mockSession = { user: { id: "user-1", email: "test@test.com" } };

describe("GET /api/people", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as any);
  });

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as any);
    const { GET } = await import("@/app/api/people/route");
    const request = { headers: new Headers(), url: "http://localhost/api/people" } as any;
    const res = await GET(request);
    expect(res.status).toBe(401);
  });

  it("returns array of persons ordered by name", async () => {
    const persons = [
      { id: "1", name: "Alice", _count: { reports: 2 } },
      { id: "2", name: "Bob", _count: { reports: 0 } },
    ];
    vi.mocked(prisma.person.findMany).mockResolvedValue(persons as any);
    const { GET } = await import("@/app/api/people/route");
    const request = { headers: new Headers(), url: "http://localhost/api/people" } as any;
    const res = await GET(request) as any;
    expect(prisma.person.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: { name: "asc" } })
    );
    expect(res.data).toEqual(persons);
  });

  it("filters by search query case-insensitively", async () => {
    const persons = [{ id: "1", name: "John Smith", _count: { reports: 1 } }];
    vi.mocked(prisma.person.findMany).mockResolvedValue(persons as any);
    const { GET } = await import("@/app/api/people/route");
    const request = {
      headers: new Headers(),
      url: "http://localhost/api/people?search=john",
    } as any;
    const res = await GET(request) as any;
    expect(prisma.person.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "user-1", name: { contains: "john", mode: "insensitive" } },
      })
    );
    expect(res.data).toEqual(persons);
  });
});

describe("POST /api/people", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as any);
  });

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as any);
    const { POST } = await import("@/app/api/people/route");
    const request = {
      headers: new Headers(),
      json: async () => ({}),
    } as any;
    const res = await POST(request);
    expect(res.status).toBe(401);
  });

  it("creates person and returns 201 with valid body", async () => {
    const created = {
      id: "p1",
      name: "Jane Doe",
      birthDatetime: new Date("1990-01-15T12:00:00Z"),
      birthLat: 51.5,
      birthLng: -0.1,
      birthPlace: "London, UK",
      notes: null,
    };
    vi.mocked(prisma.person.create).mockResolvedValue(created as any);
    const { POST } = await import("@/app/api/people/route");
    const body = {
      name: "Jane Doe",
      birthDatetime: "1990-01-15T12:00:00Z",
      birthTimezone: "Europe/London",
      birthLat: 51.5,
      birthLng: -0.1,
      birthPlace: "London, UK",
    };
    const request = {
      headers: new Headers(),
      json: async () => body,
    } as any;
    const res = await POST(request) as any;
    expect(res.status).toBe(201);
    expect(res.data).toEqual(created);
  });

  it("returns 400 when required fields are missing", async () => {
    const { POST } = await import("@/app/api/people/route");
    const request = {
      headers: new Headers(),
      json: async () => ({ name: "No Coords" }),
    } as any;
    const res = await POST(request);
    expect(res.status).toBe(400);
  });

  it("returns 400 when name is empty string", async () => {
    const { POST } = await import("@/app/api/people/route");
    const request = {
      headers: new Headers(),
      json: async () => ({
        name: "",
        birthDatetime: "1990-01-15T12:00:00Z",
        birthLat: 51.5,
        birthLng: -0.1,
        birthPlace: "London, UK",
      }),
    } as any;
    const res = await POST(request);
    expect(res.status).toBe(400);
  });
});

describe("GET /api/people/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as any);
  });

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as any);
    const { GET } = await import("@/app/api/people/[id]/route");
    const request = { headers: new Headers() } as any;
    const params = Promise.resolve({ id: "p1" });
    const res = await GET(request, { params });
    expect(res.status).toBe(401);
  });

  it("returns person with reports when found", async () => {
    const person = {
      id: "p1",
      name: "Alice",
      reports: [{ id: "r1", title: "Report 1", updatedAt: new Date() }],
    };
    vi.mocked(prisma.person.findUnique).mockResolvedValue(person as any);
    const { GET } = await import("@/app/api/people/[id]/route");
    const request = { headers: new Headers() } as any;
    const params = Promise.resolve({ id: "p1" });
    const res = await GET(request, { params }) as any;
    expect(prisma.person.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "p1", userId: "user-1" },
        include: { reports: { orderBy: { updatedAt: "desc" } } },
      })
    );
    expect(res.data).toEqual(person);
  });

  it("returns 404 when person not found", async () => {
    vi.mocked(prisma.person.findUnique).mockResolvedValue(null);
    const { GET } = await import("@/app/api/people/[id]/route");
    const request = { headers: new Headers() } as any;
    const params = Promise.resolve({ id: "nonexistent" });
    const res = await GET(request, { params });
    expect(res.status).toBe(404);
  });
});

describe("PATCH /api/people/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as any);
  });

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as any);
    const { PATCH } = await import("@/app/api/people/[id]/route");
    const request = { headers: new Headers(), json: async () => ({}) } as any;
    const params = Promise.resolve({ id: "p1" });
    const res = await PATCH(request, { params });
    expect(res.status).toBe(401);
  });

  it("updates only provided fields and returns updated person", async () => {
    const updated = { id: "p1", name: "Alice Updated", birthPlace: "Paris, FR" };
    vi.mocked(prisma.person.update).mockResolvedValue(updated as any);
    const { PATCH } = await import("@/app/api/people/[id]/route");
    const request = {
      headers: new Headers(),
      json: async () => ({ name: "Alice Updated" }),
    } as any;
    const params = Promise.resolve({ id: "p1" });
    const res = await PATCH(request, { params }) as any;
    expect(prisma.person.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "p1", userId: "user-1" },
        data: expect.objectContaining({ name: "Alice Updated" }),
      })
    );
    expect(res.data).toEqual(updated);
  });
});
