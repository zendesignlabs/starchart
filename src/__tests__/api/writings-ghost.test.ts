import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    practitionerProfile: {
      findUnique: vi.fn(),
    },
    writing: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
}));

vi.mock("@/lib/auth/server", () => ({
  auth: {
    getSession: vi.fn(),
  },
}));

vi.mock("@/lib/ghost/renderGhostHtml", () => ({
  renderGhostHtml: vi.fn(() => '<p>Editable prose</p><!--kg-card-begin: html--><div class="chart-block">chart</div><!--kg-card-end: html-->'),
}));

vi.mock("@/lib/server/secretBox", () => ({
  decryptSecret: vi.fn(() => "key:secret"),
}));

vi.mock("@zendesignlabs/starchart-ghost", () => ({
  createGhostAdminJwt: vi.fn(() => "jwt-token"),
}));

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
import { renderGhostHtml } from "@/lib/ghost/renderGhostHtml";
import { decryptSecret } from "@/lib/server/secretBox";

const mockSession = { user: { id: "user-1", email: "test@test.com" } };
const mockProfile = {
  userId: "user-1",
  ghostUrl: "https://ghost.example",
  ghostAdminApiKeyCiphertext: "encrypted-key",
};
const mockWriting = {
  id: "w1",
  title: "Ghostable Writing",
  userId: "user-1",
  shareToken: "share123",
  contentJson: { type: "doc", content: [{ type: "paragraph" }] },
  publishedContentJson: { type: "doc", content: [] },
  ghostPostId: null,
  ghostUpdatedAt: null,
};

async function post(body: unknown = {}) {
  const { POST } = await import("@/app/api/writings/[id]/ghost/route");
  const request = { json: async () => body } as any;
  return POST(request, { params: Promise.resolve({ id: "w1" }) }) as any;
}

describe("POST /api/writings/[id]/ghost", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://starchart.example");
    vi.mocked(auth.getSession).mockResolvedValue({ data: mockSession } as any);
    vi.mocked(prisma.practitionerProfile.findUnique).mockResolvedValue(mockProfile as any);
    vi.mocked(prisma.writing.findUnique).mockResolvedValue(mockWriting as any);
    vi.mocked(prisma.writing.update).mockResolvedValue({
      ...mockWriting,
      ghostPostId: "ghost-1",
      ghostPostUrl: "https://ghost.example/p/ghostable-writing",
      ghostPostSlug: "ghostable-writing",
      ghostUpdatedAt: "2026-05-15T01:00:00.000Z",
      ghostLastSyncedAt: new Date("2026-05-15T01:00:00.000Z"),
    } as any);
    vi.mocked(decryptSecret).mockReturnValue("key:secret");
    vi.stubGlobal("fetch", vi.fn(async () => ({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({
        posts: [{
          id: "ghost-1",
          url: "https://ghost.example/p/ghostable-writing",
          slug: "ghostable-writing",
          updated_at: "2026-05-15T01:00:00.000Z",
        }],
      }),
    })));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({ data: null } as any);
    const res = await post();
    expect(res.status).toBe(401);
  });

  it("requires per-user Ghost configuration", async () => {
    vi.mocked(prisma.practitionerProfile.findUnique).mockResolvedValue({ ...mockProfile, ghostAdminApiKeyCiphertext: null } as any);
    const res = await post();
    expect(res.status).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("can send an unpublished current Starchart draft to Ghost", async () => {
    const draftContent = { type: "doc", content: [{ type: "paragraph" }] };
    vi.mocked(prisma.writing.findUnique).mockResolvedValue({ ...mockWriting, shareToken: null, publishedContentJson: null } as any);
    const res = await post({ contentJson: draftContent });

    expect(res.status).toBe(200);
    expect(renderGhostHtml).toHaveBeenCalledWith(draftContent, "https://starchart.example");
    const payload = JSON.parse(vi.mocked(fetch).mock.calls[0][1]?.body as string);
    expect(payload.posts[0].canonical_url).toBeUndefined();
    expect(payload.posts[0].html).toContain("Editable prose");
  });

  it("sends modular HTML to Ghost and stores Ghost metadata", async () => {
    const currentContent = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Current" }] }] };
    const res = await post({ contentJson: currentContent, status: "published", tags: ["Ignored"] });

    expect(renderGhostHtml).toHaveBeenCalledWith(currentContent, "https://starchart.example");
    expect(decryptSecret).toHaveBeenCalledWith("encrypted-key");
    expect(fetch).toHaveBeenCalledWith(
      new URL("https://ghost.example/ghost/api/admin/posts/?source=html"),
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ Authorization: "Ghost jwt-token" }),
      })
    );
    const payload = JSON.parse(vi.mocked(fetch).mock.calls[0][1]?.body as string);
    expect(payload.posts[0]).toEqual(expect.objectContaining({
      title: "Ghostable Writing",
      status: "draft",
      html: expect.stringContaining("kg-card-begin: html"),
      canonical_url: "https://starchart.example/w/share123",
      tags: ["Starchart"],
    }));
    expect(prisma.writing.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "w1", userId: "user-1" },
        data: expect.objectContaining({
          ghostPostId: "ghost-1",
          ghostPostUrl: "https://ghost.example/p/ghostable-writing",
          ghostPostSlug: "ghostable-writing",
          ghostUpdatedAt: "2026-05-15T01:00:00.000Z",
          ghostLastSyncHash: expect.any(String),
          ghostLastSyncedAt: expect.any(Date),
        }),
      })
    );
    expect(res.data.ghostPostUrl).toBe("https://ghost.example/p/ghostable-writing");
  });

  it("checks an existing Ghost post before updating it", async () => {
    vi.mocked(prisma.writing.findUnique).mockResolvedValue({
      ...mockWriting,
      ghostPostId: "ghost-existing",
      ghostUpdatedAt: "2026-05-14T01:00:00.000Z",
    } as any);
    vi.mocked(fetch)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => JSON.stringify({
          posts: [{ id: "ghost-existing", updated_at: "2026-05-16T01:00:00.000Z" }],
        }),
      } as any)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => JSON.stringify({
          posts: [{
            id: "ghost-existing",
            url: "https://ghost.example/p/ghostable-writing",
            slug: "ghostable-writing",
            updated_at: "2026-05-16T01:01:00.000Z",
          }],
        }),
      } as any);

    const res = await post();

    expect(res.status).toBe(200);
    expect(fetch).toHaveBeenNthCalledWith(
      1,
      new URL("https://ghost.example/ghost/api/admin/posts/ghost-existing/?formats=html,lexical"),
      expect.objectContaining({ method: "GET" })
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      new URL("https://ghost.example/ghost/api/admin/posts/ghost-existing/?source=html"),
      expect.objectContaining({ method: "PUT" })
    );
    const updatePayload = JSON.parse(vi.mocked(fetch).mock.calls[1][1]?.body as string);
    expect(updatePayload.posts[0].updated_at).toBe("2026-05-16T01:00:00.000Z");
  });

  it("creates a fresh Ghost draft when the saved Ghost draft was deleted", async () => {
    vi.mocked(prisma.writing.findUnique).mockResolvedValue({
      ...mockWriting,
      ghostPostId: "ghost-deleted",
      ghostPostUrl: "https://ghost.example/p/deleted",
      ghostPostSlug: "deleted",
      ghostUpdatedAt: "2026-05-14T01:00:00.000Z",
    } as any);
    vi.mocked(prisma.writing.update).mockResolvedValue({
      ...mockWriting,
      ghostPostId: "ghost-new",
      ghostPostUrl: "https://ghost.example/p/ghostable-writing-new",
      ghostPostSlug: "ghostable-writing-new",
      ghostUpdatedAt: "2026-05-17T01:00:00.000Z",
      ghostLastSyncedAt: new Date("2026-05-17T01:00:00.000Z"),
    } as any);
    vi.mocked(fetch)
      .mockResolvedValueOnce({
        ok: false,
        status: 404,
        statusText: "Not Found",
        text: async () => JSON.stringify({ errors: [{ message: "Resource not found" }] }),
      } as any)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => JSON.stringify({
          posts: [{
            id: "ghost-new",
            url: "https://ghost.example/p/ghostable-writing-new",
            slug: "ghostable-writing-new",
            updated_at: "2026-05-17T01:00:00.000Z",
          }],
        }),
      } as any);

    const res = await post();

    expect(res.status).toBe(200);
    expect(fetch).toHaveBeenNthCalledWith(
      1,
      new URL("https://ghost.example/ghost/api/admin/posts/ghost-deleted/?formats=html,lexical"),
      expect.objectContaining({ method: "GET" })
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      new URL("https://ghost.example/ghost/api/admin/posts/?source=html"),
      expect.objectContaining({ method: "POST" })
    );
    expect(prisma.writing.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          ghostPostId: "ghost-new",
          ghostPostUrl: "https://ghost.example/p/ghostable-writing-new",
          ghostPostSlug: "ghostable-writing-new",
        }),
      })
    );
    expect(res.data.ghostPostUrl).toBe("https://ghost.example/p/ghostable-writing-new");
  });
});
