import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock prisma
vi.mock("@/lib/prisma", () => ({
  prisma: {
    person: {
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  },
}));

// Mock Neon Auth session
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

// Mock sfcht parser
vi.mock("@/lib/sfcht-parser", () => ({
  parseSFcht: vi.fn(),
}));

import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth/server";
import { parseSFcht } from "@/lib/sfcht-parser";

const mockSession = { user: { id: "user-1", email: "test@test.com" } };

const mockRecord = {
  name: "Jane Doe",
  birthDate: "1990-01-15",
  birthTime: "12:00",
  utcOffsetHours: 0,
  birthPlace: "London, UK",
  birthLat: 51.5,
  birthLng: -0.1,
};

const mockPersonResult = {
  id: "p1",
  name: "Jane Doe",
  birthDatetime: new Date("1990-01-15T12:00:00Z"),
  birthTimezone: "UTC",
  birthLat: 51.5,
  birthLng: -0.1,
  birthPlace: "London, UK",
  notes: null,
  chartData: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

function makeRequest(files: Array<{ name: string }> = [{ name: "test.SFcht" }]) {
  const mockFiles = files.map((f) => ({
    name: f.name,
    arrayBuffer: async () => new ArrayBuffer(0),
  }));
  const mockFormData = { getAll: vi.fn().mockReturnValue(mockFiles) };
  return {
    headers: new Headers(),
    formData: async () => mockFormData,
  } as any;
}

describe("POST /api/people/import", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as any);
  });

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as any);
    const { POST } = await import("@/app/api/people/import/route");
    const res = await POST(makeRequest());
    expect(res.status).toBe(401);
  });

  it("creates person record from parsed SFcht data", async () => {
    vi.mocked(parseSFcht).mockReturnValue([mockRecord]);
    vi.mocked(prisma.person.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.person.create).mockResolvedValue(mockPersonResult as any);

    const { POST } = await import("@/app/api/people/import/route");
    const res = await POST(makeRequest()) as any;

    expect(res.status).toBe(200);
    expect(prisma.person.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          name: "Jane Doe",
          birthDatetime: expect.any(Date),
          birthTimezone: "UTC",
          birthLat: 51.5,
          birthLng: -0.1,
          birthPlace: "London, UK",
        }),
      })
    );
    expect(res.data).toEqual(
      expect.objectContaining({ created: 1, updated: 0, errors: [] })
    );
  });

  it("skips person when name already exists (case-insensitive)", async () => {
    const dupRecord = { ...mockRecord, name: "Jane Doe" };
    vi.mocked(parseSFcht).mockReturnValue([dupRecord]);
    vi.mocked(prisma.person.findFirst).mockResolvedValue(mockPersonResult as any);

    const { POST } = await import("@/app/api/people/import/route");
    const res = await POST(makeRequest()) as any;

    expect(prisma.person.create).not.toHaveBeenCalled();
    expect(res.data).toEqual(
      expect.objectContaining({ created: 0, updated: 1, errors: [] })
    );
  });

  it("returns error entry when file cannot be parsed", async () => {
    vi.mocked(parseSFcht).mockReturnValue([]);

    const { POST } = await import("@/app/api/people/import/route");
    const res = await POST(makeRequest([{ name: "corrupt.SFcht" }])) as any;

    expect(res.data.errors).toHaveLength(1);
    expect(res.data.errors[0]).toMatchObject({
      filename: "corrupt.SFcht",
      reason: expect.any(String),
    });
    expect(res.data.created).toBe(0);
    expect(res.data.updated).toBe(0);
  });

  it("handles multiple files in single request", async () => {
    const record1 = { ...mockRecord, name: "Alice" };
    const record2 = { ...mockRecord, name: "Bob" };
    vi.mocked(parseSFcht)
      .mockReturnValueOnce([record1])
      .mockReturnValueOnce([record2]);
    vi.mocked(prisma.person.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.person.create).mockResolvedValue(mockPersonResult as any);

    const { POST } = await import("@/app/api/people/import/route");
    const res = await POST(
      makeRequest([{ name: "file1.SFcht" }, { name: "file2.SFcht" }])
    ) as any;

    expect(prisma.person.create).toHaveBeenCalledTimes(2);
    expect(res.data).toEqual(
      expect.objectContaining({ created: 2, updated: 0, errors: [] })
    );
  });

  it("returns correct combined counts for mixed results", async () => {
    const record1 = { ...mockRecord, name: "Alice" };   // will be created
    const record2 = { ...mockRecord, name: "Bob" };     // will be skipped (dup)

    vi.mocked(parseSFcht)
      .mockReturnValueOnce([record1])    // file 1 parses ok
      .mockReturnValueOnce([record2])    // file 2 parses ok
      .mockReturnValueOnce([]);          // file 3 fails parse

    vi.mocked(prisma.person.findFirst)
      .mockResolvedValueOnce(null)                          // Alice — not a dup
      .mockResolvedValueOnce(mockPersonResult as any);      // Bob — is a dup

    vi.mocked(prisma.person.create).mockResolvedValue(mockPersonResult as any);

    const { POST } = await import("@/app/api/people/import/route");
    const res = await POST(
      makeRequest([
        { name: "alice.SFcht" },
        { name: "bob.SFcht" },
        { name: "corrupt.SFcht" },
      ])
    ) as any;

    expect(res.data.created).toBe(1);
    expect(res.data.updated).toBe(1);
    expect(res.data.errors).toHaveLength(1);
    expect(res.data.errors[0]).toMatchObject({
      filename: "corrupt.SFcht",
      reason: expect.any(String),
    });
  });
});
