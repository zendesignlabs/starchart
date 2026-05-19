import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth/server";
import bcrypt from "bcryptjs";

// GET /api/reports/[id] — return full report including person
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { data: session } = await auth.getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = session.user.id;

  const { id } = await params;

  const report = await prisma.report.findUnique({
    where: { id, userId },
    include: {
      person: { select: { id: true, name: true } },
    },
  });

  if (!report) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(report);
}

const PatchReportSchema = z.object({
  contentJson: z.unknown().optional(),
  title: z.string().optional(),
  reportContext: z.string().nullable().optional(),
  sharePassword: z.string().optional(),
  expectedUpdatedAt: z.string().optional(),
});

// PATCH /api/reports/[id] — update contentJson, title, reportContext, or sharePassword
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

  // Check if report exists and belongs to this user
  const existing = await prisma.report.findUnique({ where: { id, userId } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json();
  const parsed = PatchReportSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request body", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const { contentJson, title, reportContext, sharePassword, expectedUpdatedAt } = parsed.data;

  // Conflict detection: if client sends expectedUpdatedAt, check if someone else
  // modified the document since then (only for content saves)
  let conflict = false;
  if (expectedUpdatedAt && contentJson !== undefined) {
    const expected = new Date(expectedUpdatedAt);
    if (existing.updatedAt.getTime() - expected.getTime() > 2000) {
      conflict = true;
    }
  }

  // Build update data — only include provided fields
  const updateData: Record<string, unknown> = {};
  if (contentJson !== undefined) updateData.contentJson = contentJson;
  if (title !== undefined) updateData.title = title;
  if (reportContext !== undefined) updateData.reportContext = reportContext?.trim() || null;
  if (sharePassword !== undefined) {
    updateData.sharePasswordHash = await bcrypt.hash(sharePassword, 10);
  }

  const report = await prisma.report.update({
    where: { id, userId },
    data: updateData,
  });

  return NextResponse.json({ id: report.id, updatedAt: report.updatedAt.toISOString(), conflict });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { data: session } = await auth.getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = session.user.id;

  const { id } = await params;

  // Verify ownership before deleting — return 404 to avoid revealing cross-tenant resource existence
  const existing = await prisma.report.findUnique({ where: { id, userId } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.report.delete({ where: { id, userId } });

  return NextResponse.json({ deleted: true });
}
