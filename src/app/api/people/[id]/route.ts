import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth/server";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const updatePersonSchema = z.object({
  name: z.string().min(1).optional(),
  birthDatetime: z.string().optional(),
  birthTimezone: z.string().optional(),
  birthLat: z.number().optional(),
  birthLng: z.number().optional(),
  birthPlace: z.string().min(1).optional(),
  notes: z.string().optional(),
});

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

  const person = await prisma.person.findUnique({
    where: { id, userId },
    include: { reports: { orderBy: { updatedAt: "desc" } } },
  });

  if (!person) {
    return NextResponse.json({ error: "Person not found" }, { status: 404 });
  }

  return NextResponse.json(person);
}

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
  const body = await request.json();
  const parsed = updatePersonSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const { birthDatetime, ...rest } = parsed.data;
  const updateData: Record<string, unknown> = { ...rest };

  if (birthDatetime) {
    updateData.birthDatetime = new Date(birthDatetime);
  }

  const person = await prisma.person.update({
    where: { id, userId },
    data: updateData,
  });

  return NextResponse.json(person);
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
  const person = await prisma.person.findUnique({ where: { id, userId } });
  if (!person) {
    return NextResponse.json({ error: "Person not found" }, { status: 404 });
  }

  // Delete associated reports first, then the person
  await prisma.report.deleteMany({ where: { personId: id, userId } });
  await prisma.person.delete({ where: { id, userId } });

  return NextResponse.json({ deleted: true });
}
