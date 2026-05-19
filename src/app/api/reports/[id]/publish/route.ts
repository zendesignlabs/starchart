import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth/server";
import { NextRequest, NextResponse } from "next/server";
import { nanoid } from "nanoid";
import bcrypt from "bcryptjs";

interface MapBlockNode {
  type: "mapBlock";
  attrs: {
    mapState: Record<string, unknown> & { staticImage?: unknown; lines?: unknown[] };
    personId?: string;
  };
}

// Walk contentJson recursively and find all mapBlock nodes (re-render static image every publish)
function findMapBlocks(doc: unknown): MapBlockNode[] {
  const results: MapBlockNode[] = [];
  function walk(node: unknown) {
    if (!node || typeof node !== "object") return;
    const n = node as Record<string, unknown>;
    if (n.type === "mapBlock" && n.attrs && typeof n.attrs === "object") {
      results.push(n as unknown as MapBlockNode);
    }
    const content = n.content;
    if (Array.isArray(content)) {
      content.forEach(walk);
    }
  }
  walk(doc);
  return results;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { data: session } = await auth.getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = session.user.id;

  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const { password, contentJson: bodyContentJson } = body as { password?: string; contentJson?: unknown };

  // Verify ownership before publishing — return 404 to avoid revealing cross-tenant resource existence
  const report = await prisma.report.findUnique({ where: { id, userId } });
  if (!report) {
    return NextResponse.json({ error: "Report not found" }, { status: 404 });
  }

  try {
    const shareToken = report.shareToken ?? nanoid(12);
    const sharePasswordHash = password
      ? await bcrypt.hash(password, 10)
      : null;

    // Prefer the content sent from the client (always current) over the DB copy
    const contentJson = bodyContentJson ?? (report.contentJson as unknown);
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    const authCookie = request.headers.get("cookie") ?? "";
    const mapBlocks = findMapBlocks(contentJson);

    await Promise.all(mapBlocks.map(async (node) => {
      try {
        // If lines are missing or empty, fetch them so they appear in both
        // the static image and the interactive modal (via data-mapstate)
        if (!node.attrs.mapState.lines || (node.attrs.mapState.lines as unknown[]).length === 0) {
          const personId = node.attrs.personId;
          if (personId) {
            const linesRes = await fetch(`${appUrl}/api/maps/lines/${personId}`, {
              headers: { Cookie: authCookie },
            });
            if (linesRes.ok) {
              const { lines } = await linesRes.json();
              node.attrs.mapState.lines = lines;
            }
          }
        }

        const renderRes = await fetch(`${appUrl}/api/maps/render`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Cookie: authCookie },
          body: JSON.stringify({ mapState: node.attrs.mapState, reportId: id }),
        });
        if (renderRes.ok) {
          const { staticImage } = await renderRes.json();
          node.attrs.mapState.staticImage = staticImage;
        }
      } catch (err) {
        console.warn("[publish] map render failed for a block:", err);
        // Non-fatal: continue publishing without static image
      }
    }));

    const updated = await prisma.report.update({
      where: { id, userId },
      data: {
        status: "PUBLISHED",
        shareToken,
        publishedContentJson: contentJson as never,
        // Always persist the canonical content (either freshly sent or freshly mutated with staticImage)
        contentJson: contentJson as never,
        ...(sharePasswordHash !== null ? { sharePasswordHash } : {}),
      },
    });

    return NextResponse.json({ shareToken: updated.shareToken, updatedAt: updated.updatedAt.toISOString() });
  } catch (err: unknown) {
    if (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      (err as { code: string }).code === "P2025"
    ) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }
    throw err;
  }
}
