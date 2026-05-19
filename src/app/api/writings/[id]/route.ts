import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth/server";
import bcrypt from "bcryptjs";

// GET /api/writings/[id] — return single writing or 404
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { data: session } = await auth.getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const { id } = await params;

  const writing = await prisma.writing.findUnique({ where: { id, userId } });

  if (!writing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(writing);
}

const PatchWritingSchema = z.object({
  contentJson: z.unknown().optional(),
  title: z.string().optional(),
  chartContextsJson: z.unknown().optional(),
  sharePassword: z.string().optional(),
  expectedUpdatedAt: z.string().optional(),
});

// PATCH /api/writings/[id] — update title, contentJson, chartContextsJson, or sharePassword
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { data: session } = await auth.getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const { id } = await params;

  const existing = await prisma.writing.findUnique({ where: { id, userId } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json();
  const parsed = PatchWritingSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request body", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const { contentJson, title, chartContextsJson, sharePassword, expectedUpdatedAt } = parsed.data;

  // Conflict detection: if client sends expectedUpdatedAt, check if someone else
  // modified the document since then (only for content saves, not title/context syncs)
  let conflict = false;
  if (expectedUpdatedAt && contentJson !== undefined) {
    const expected = new Date(expectedUpdatedAt);
    // Allow 2s tolerance for clock drift / rapid saves
    if (existing.updatedAt.getTime() - expected.getTime() > 2000) {
      conflict = true;
    }
  }

  // Build update data — only include provided fields
  const updateData: Record<string, unknown> = {};
  if (contentJson !== undefined) updateData.contentJson = contentJson;
  if (title !== undefined) updateData.title = title;
  if (chartContextsJson !== undefined) updateData.chartContextsJson = chartContextsJson;
  if (sharePassword !== undefined) {
    updateData.sharePasswordHash = await bcrypt.hash(sharePassword, 10);
  }

  const writing = await prisma.writing.update({
    where: { id, userId },
    data: updateData,
  });

  return NextResponse.json({ id: writing.id, updatedAt: writing.updatedAt.toISOString(), conflict });
}

// DELETE /api/writings/[id] — delete writing or 404
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { data: session } = await auth.getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const { id } = await params;

  const existing = await prisma.writing.findUnique({ where: { id, userId } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.writing.delete({ where: { id, userId } });

  return NextResponse.json({ deleted: true });
}
