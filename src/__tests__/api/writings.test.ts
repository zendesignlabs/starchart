import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// Mock prisma
vi.mock("@/lib/prisma", () => ({
  prisma: {
    writing: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

// Mock auth
vi.mock("@/lib/auth/server", () => ({
  auth: {
    getSession: vi.fn(),
  },
}));

import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth/server";

const mockSession = { user: { id: "user-1", email: "admin@test.com" } };

function makeRequest(
  url: string,
  method = "GET",
  body?: unknown
): NextRequest {
  return new NextRequest(url, {
    method,
    headers: { "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

// ─── POST /api/writings ───────────────────────────────────────────────────────

describe("POST /api/writings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates writing with default title 'Untitled Writing' and returns 201", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    const createdWriting = {
      id: "writing-1",
      title: "Untitled Writing",
      contentJson: { type: "doc", content: [] },
      chartContextsJson: [],
      status: "DRAFT",
      shareToken: null,
      sharePasswordHash: null,
      publishedContentJson: null,
      createdAt: new Date("2024-06-01T00:00:00.000Z"),
      updatedAt: new Date("2024-06-01T00:00:00.000Z"),
    };
    vi.mocked(prisma.writing.create).mockResolvedValue(createdWriting as never);

    const { POST } = await import("@/app/api/writings/route");
    const request = makeRequest("http://localhost:3000/api/writings", "POST");
    const response = await POST(request);

    expect(response.status).toBe(201);
    const data = await response.json();
    expect(data.id).toBe("writing-1");
    expect(data.title).toBe("Untitled Writing");
    // Verify prisma was called with correct defaults
    expect(prisma.writing.create).toHaveBeenCalledWith({
      data: {
        userId: "user-1",
        title: "Untitled Writing",
        contentJson: { type: "doc", content: [] },
        chartContextsJson: [],
      },
    });
  });

  it("returns 401 for unauthenticated requests", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as any);

    const { POST } = await import("@/app/api/writings/route");
    const request = makeRequest("http://localhost:3000/api/writings", "POST");
    const response = await POST(request);

    expect(response.status).toBe(401);
  });
});

// ─── GET /api/writings ────────────────────────────────────────────────────────

describe("GET /api/writings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns array of all writings ordered by updatedAt desc", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    const mockWritings = [
      { id: "writing-2", title: "Second", updatedAt: new Date("2024-07-01") },
      { id: "writing-1", title: "First", updatedAt: new Date("2024-06-01") },
    ];
    vi.mocked(prisma.writing.findMany).mockResolvedValue(mockWritings as never);

    const { GET } = await import("@/app/api/writings/route");
    const request = makeRequest("http://localhost:3000/api/writings");
    const response = await GET(request);

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(Array.isArray(data)).toBe(true);
    expect(data).toHaveLength(2);
    expect(data[0].id).toBe("writing-2");
    expect(prisma.writing.findMany).toHaveBeenCalledWith({
      where: { userId: "user-1" },
      orderBy: { updatedAt: "desc" },
    });
  });

  it("returns 401 for unauthenticated GET requests", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as any);

    const { GET } = await import("@/app/api/writings/route");
    const request = makeRequest("http://localhost:3000/api/writings");
    const response = await GET(request);

    expect(response.status).toBe(401);
  });
});

// ─── GET /api/writings/[id] ───────────────────────────────────────────────────

describe("GET /api/writings/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns single writing by id", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    const mockWriting = {
      id: "writing-1",
      title: "My Writing",
      contentJson: { type: "doc", content: [] },
      chartContextsJson: [],
      updatedAt: new Date("2024-06-01T00:00:00.000Z"),
    };
    vi.mocked(prisma.writing.findUnique).mockResolvedValue(mockWriting as never);

    const { GET } = await import("@/app/api/writings/[id]/route");
    const request = makeRequest("http://localhost:3000/api/writings/writing-1");
    const response = await GET(request, {
      params: Promise.resolve({ id: "writing-1" }),
    });

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.id).toBe("writing-1");
    expect(data.title).toBe("My Writing");
  });

  it("returns 404 if writing not found", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    vi.mocked(prisma.writing.findUnique).mockResolvedValue(null);

    const { GET } = await import("@/app/api/writings/[id]/route");
    const request = makeRequest("http://localhost:3000/api/writings/nonexistent");
    const response = await GET(request, {
      params: Promise.resolve({ id: "nonexistent" }),
    });

    expect(response.status).toBe(404);
  });

  it("returns 401 for unauthenticated GET by id", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as any);

    const { GET } = await import("@/app/api/writings/[id]/route");
    const request = makeRequest("http://localhost:3000/api/writings/writing-1");
    const response = await GET(request, {
      params: Promise.resolve({ id: "writing-1" }),
    });

    expect(response.status).toBe(401);
  });
});

// ─── PATCH /api/writings/[id] ─────────────────────────────────────────────────

describe("PATCH /api/writings/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("updates title and returns { id, updatedAt }", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    const existingWriting = { id: "writing-1", title: "Old Title" };
    const updatedWriting = {
      id: "writing-1",
      updatedAt: new Date("2024-06-01T12:00:00.000Z"),
    };
    vi.mocked(prisma.writing.findUnique).mockResolvedValue(existingWriting as never);
    vi.mocked(prisma.writing.update).mockResolvedValue(updatedWriting as never);

    const { PATCH } = await import("@/app/api/writings/[id]/route");
    const request = makeRequest(
      "http://localhost:3000/api/writings/writing-1",
      "PATCH",
      { title: "New Title" }
    );
    const response = await PATCH(request, {
      params: Promise.resolve({ id: "writing-1" }),
    });

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.id).toBe("writing-1");
    expect(data.updatedAt).toBe("2024-06-01T12:00:00.000Z");
  });

  it("updates contentJson", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    const existingWriting = { id: "writing-1", title: "Old" };
    const updatedWriting = {
      id: "writing-1",
      updatedAt: new Date("2024-06-01T12:00:00.000Z"),
    };
    vi.mocked(prisma.writing.findUnique).mockResolvedValue(existingWriting as never);
    vi.mocked(prisma.writing.update).mockResolvedValue(updatedWriting as never);

    const { PATCH } = await import("@/app/api/writings/[id]/route");
    const request = makeRequest(
      "http://localhost:3000/api/writings/writing-1",
      "PATCH",
      { contentJson: { type: "doc", content: [{ type: "paragraph" }] } }
    );
    const response = await PATCH(request, {
      params: Promise.resolve({ id: "writing-1" }),
    });

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.updatedAt).toBe("2024-06-01T12:00:00.000Z");
  });

  it("persists chartContextsJson array", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    const existingWriting = { id: "writing-1", title: "Chart Writing" };
    const updatedWriting = {
      id: "writing-1",
      updatedAt: new Date("2024-06-01T12:00:00.000Z"),
    };
    vi.mocked(prisma.writing.findUnique).mockResolvedValue(existingWriting as never);
    vi.mocked(prisma.writing.update).mockResolvedValue(updatedWriting as never);

    const { PATCH } = await import("@/app/api/writings/[id]/route");
    const chartContexts = [
      { id: "ctx-1", source: "person", personId: "p-1", personName: "Alice" },
    ];
    const request = makeRequest(
      "http://localhost:3000/api/writings/writing-1",
      "PATCH",
      { chartContextsJson: chartContexts }
    );
    const response = await PATCH(request, {
      params: Promise.resolve({ id: "writing-1" }),
    });

    expect(response.status).toBe(200);
    const updateCall = vi.mocked(prisma.writing.update).mock.calls[0][0];
    expect(updateCall.data).toHaveProperty("chartContextsJson");
    expect(updateCall.data.chartContextsJson).toEqual(chartContexts);
  });

  it("hashes sharePassword and stores as sharePasswordHash", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    const existingWriting = { id: "writing-1", title: "Writing" };
    const updatedWriting = {
      id: "writing-1",
      updatedAt: new Date("2024-06-01T12:00:00.000Z"),
    };
    vi.mocked(prisma.writing.findUnique).mockResolvedValue(existingWriting as never);
    vi.mocked(prisma.writing.update).mockResolvedValue(updatedWriting as never);

    const { PATCH } = await import("@/app/api/writings/[id]/route");
    const request = makeRequest(
      "http://localhost:3000/api/writings/writing-1",
      "PATCH",
      { sharePassword: "mysecret" }
    );
    await PATCH(request, { params: Promise.resolve({ id: "writing-1" }) });

    const updateCall = vi.mocked(prisma.writing.update).mock.calls[0][0];
    expect(updateCall.data).toHaveProperty("sharePasswordHash");
    expect(updateCall.data).not.toHaveProperty("sharePassword");
    expect(typeof (updateCall.data as Record<string, unknown>).sharePasswordHash).toBe("string");
    expect(
      (updateCall.data as Record<string, unknown>).sharePasswordHash as string
    ).toMatch(/^\$2[ab]?\$[0-9]+\$/);
  });

  it("returns 404 if writing not found", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    vi.mocked(prisma.writing.findUnique).mockResolvedValue(null);

    const { PATCH } = await import("@/app/api/writings/[id]/route");
    const request = makeRequest(
      "http://localhost:3000/api/writings/nonexistent",
      "PATCH",
      { title: "New Title" }
    );
    const response = await PATCH(request, {
      params: Promise.resolve({ id: "nonexistent" }),
    });

    expect(response.status).toBe(404);
  });

  it("returns 401 for unauthenticated PATCH", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as any);

    const { PATCH } = await import("@/app/api/writings/[id]/route");
    const request = makeRequest(
      "http://localhost:3000/api/writings/writing-1",
      "PATCH",
      { title: "New Title" }
    );
    const response = await PATCH(request, {
      params: Promise.resolve({ id: "writing-1" }),
    });

    expect(response.status).toBe(401);
  });
});

// ─── DELETE /api/writings/[id] ────────────────────────────────────────────────

describe("DELETE /api/writings/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("deletes writing and returns { deleted: true }", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    const existingWriting = { id: "writing-1", title: "Writing" };
    vi.mocked(prisma.writing.findUnique).mockResolvedValue(existingWriting as never);
    vi.mocked(prisma.writing.delete).mockResolvedValue(existingWriting as never);

    const { DELETE } = await import("@/app/api/writings/[id]/route");
    const request = makeRequest(
      "http://localhost:3000/api/writings/writing-1",
      "DELETE"
    );
    const response = await DELETE(request, {
      params: Promise.resolve({ id: "writing-1" }),
    });

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.deleted).toBe(true);
  });

  it("returns 404 for nonexistent writing", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as never);
    vi.mocked(prisma.writing.findUnique).mockResolvedValue(null);

    const { DELETE } = await import("@/app/api/writings/[id]/route");
    const request = makeRequest(
      "http://localhost:3000/api/writings/nonexistent",
      "DELETE"
    );
    const response = await DELETE(request, {
      params: Promise.resolve({ id: "nonexistent" }),
    });

    expect(response.status).toBe(404);
  });

  it("returns 401 for unauthenticated DELETE", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as any);

    const { DELETE } = await import("@/app/api/writings/[id]/route");
    const request = makeRequest(
      "http://localhost:3000/api/writings/writing-1",
      "DELETE"
    );
    const response = await DELETE(request, {
      params: Promise.resolve({ id: "writing-1" }),
    });

    expect(response.status).toBe(401);
  });
});
