import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createGhostAdminJwt } from "@zendesignlabs/starchart-ghost";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth/server";
import { renderGhostHtml } from "@/lib/ghost/renderGhostHtml";
import { decryptSecret } from "@/lib/server/secretBox";

interface GhostPostResult {
  id: string;
  slug?: string;
  url?: string;
  updatedAt?: string;
}

class GhostAdminApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
    this.name = "GhostAdminApiError";
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { data: session } = await auth.getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!appUrl) {
    return NextResponse.json(
      { error: "Starchart public URL is not configured. Set NEXT_PUBLIC_APP_URL." },
      { status: 501 }
    );
  }

  const profile = await prisma.practitionerProfile.findUnique({ where: { userId: session.user.id } });
  if (!profile?.ghostUrl || !profile.ghostAdminApiKeyCiphertext) {
    return NextResponse.json(
      { error: "Connect your Ghost site in Settings before sending drafts to Ghost." },
      { status: 400 }
    );
  }

  let ghostAdminApiKey: string;
  try {
    ghostAdminApiKey = decryptSecret(profile.ghostAdminApiKeyCiphertext);
  } catch (err) {
    console.error("[ghost-publish] failed to decrypt Ghost credential", err);
    return NextResponse.json(
      { error: "Ghost credentials could not be read. Reconnect Ghost in Settings." },
      { status: 500 }
    );
  }

  const { id } = await params;
  const body = await request.json().catch(() => ({})) as { contentJson?: unknown };

  const writing = await prisma.writing.findUnique({ where: { id, userId: session.user.id } });
  if (!writing) {
    return NextResponse.json({ error: "Writing not found" }, { status: 404 });
  }

  const sourceContentJson = body.contentJson ?? writing.publishedContentJson ?? writing.contentJson;
  const renderedHtml = renderGhostHtml(sourceContentJson, appUrl);
  const canonicalUrl = writing.shareToken ? new URL(`/w/${writing.shareToken}`, appUrl).toString() : undefined;
  const syncHash = createHash("sha256")
    .update(JSON.stringify({ title: writing.title, renderedHtml, canonicalUrl, status: "draft" }))
    .digest("hex");

  try {
    const ghostPost = await upsertGhostPostFromHtml(
      { url: profile.ghostUrl, adminApiKey: ghostAdminApiKey },
      {
        id: writing.ghostPostId ?? undefined,
        updatedAt: writing.ghostUpdatedAt ?? undefined,
        title: writing.title,
        html: renderedHtml,
        canonicalUrl,
        sourceId: writing.id,
      }
    );

    const updated = await prisma.writing.update({
      where: { id: writing.id, userId: session.user.id },
      data: {
        ghostPostId: ghostPost.id,
        ghostPostUrl: ghostPost.url ?? null,
        ghostPostSlug: ghostPost.slug ?? null,
        ghostUpdatedAt: ghostPost.updatedAt ?? null,
        ghostLastSyncHash: syncHash,
        ghostLastSyncedAt: new Date(),
      },
    });

    return NextResponse.json({
      ghostPostId: updated.ghostPostId,
      ghostPostUrl: updated.ghostPostUrl,
      ghostPostSlug: updated.ghostPostSlug,
      ghostUpdatedAt: updated.ghostUpdatedAt,
      ghostLastSyncedAt: updated.ghostLastSyncedAt?.toISOString() ?? null,
    });
  } catch (err) {
    console.error("[ghost-publish] failed", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Ghost publish failed" },
      { status: 502 }
    );
  }
}

async function upsertGhostPostFromHtml(
  config: { url: string; adminApiKey: string },
  input: {
    id?: string;
    updatedAt?: string | Date | null;
    title: string;
    html: string;
    canonicalUrl?: string;
    sourceId: string;
  }
): Promise<GhostPostResult> {
  if (input.id) {
    // Ghost drafts can be deleted directly in Ghost. Always verify that the
    // saved post ID still exists before attempting to update it; if it is gone,
    // create a fresh draft and let the database update below replace the stale
    // linkage.
    const updatedAt = await readGhostUpdatedAt(config, input.id);
    if (updatedAt) {
      try {
        const response = await ghostRequest(config, `/ghost/api/admin/posts/${encodeURIComponent(input.id)}/?source=html`, {
          method: "PUT",
          body: JSON.stringify({ posts: [toGhostPayload(input, updatedAt)] }),
        });
        return normalizePostResult(response);
      } catch (err) {
        if (!(err instanceof GhostAdminApiError) || err.status !== 404) throw err;
        // Race condition: post existed during the check but was deleted before
        // update. Fall through and create a new draft.
      }
    }
  }

  return createGhostPostFromHtml(config, input);
}

async function createGhostPostFromHtml(
  config: { url: string; adminApiKey: string },
  input: {
    title: string;
    html: string;
    canonicalUrl?: string;
    sourceId: string;
  }
): Promise<GhostPostResult> {
  const response = await ghostRequest(config, "/ghost/api/admin/posts/?source=html", {
    method: "POST",
    body: JSON.stringify({ posts: [toGhostPayload(input)] }),
  });
  return normalizePostResult(response);
}

function toGhostPayload(
  input: { title: string; html: string; canonicalUrl?: string; sourceId: string },
  updatedAt?: string
) {
  return pruneUndefined({
    title: input.title,
    html: input.html,
    status: "draft",
    canonical_url: input.canonicalUrl,
    tags: ["Starchart"],
    codeinjection_foot: `<!-- starchart-source-id:${safeCommentValue(input.sourceId)} -->`,
    updated_at: updatedAt,
  });
}

async function readGhostUpdatedAt(config: { url: string; adminApiKey: string }, id: string): Promise<string | undefined> {
  try {
    const response = await ghostRequest(config, `/ghost/api/admin/posts/${encodeURIComponent(id)}/?formats=html,lexical`, {
      method: "GET",
    });
    return normalizePostResult(response).updatedAt;
  } catch (err) {
    if (err instanceof GhostAdminApiError && err.status === 404) return undefined;
    throw err;
  }
}

async function ghostRequest(config: { url: string; adminApiKey: string }, path: string, init: RequestInit) {
  const url = new URL(path, config.url.endsWith("/") ? config.url : `${config.url}/`);
  const token = createGhostAdminJwt(config.adminApiKey);
  const response = await fetch(url, {
    ...init,
    headers: {
      Accept: "application/json",
      "Accept-Version": "v6.0",
      Authorization: `Ghost ${token}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  const text = await response.text();
  const body = text ? JSON.parse(text) : null;
  if (!response.ok) {
    const detail = extractGhostError(body) ?? response.statusText;
    throw new GhostAdminApiError(response.status, `Ghost Admin API ${response.status}: ${detail}`);
  }
  return body;
}

function normalizePostResult(response: unknown): GhostPostResult {
  const post = (response as { posts?: Array<Record<string, unknown>> }).posts?.[0];
  if (!post) throw new Error("Ghost response did not include a post");
  return {
    id: String(post.id),
    slug: typeof post.slug === "string" ? post.slug : undefined,
    url: typeof post.url === "string" ? post.url : undefined,
    updatedAt: typeof post.updated_at === "string" ? post.updated_at : undefined,
  };
}

function pruneUndefined(obj: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(obj).filter(([, value]) => value !== undefined));
}

function safeCommentValue(value: string) {
  return value.replace(/-->/g, "").replace(/[\r\n]/g, " ");
}

function extractGhostError(body: unknown) {
  const errors = (body as { errors?: Array<{ message?: string }> } | null)?.errors;
  return errors?.map((error) => error.message).filter(Boolean).join("; ");
}
