import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth/server";

// GET /api/macros/[id] — get a single macro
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

  const macro = await prisma.macro.findUnique({ where: { id, userId } });
  if (!macro) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(macro);
}

const PatchMacroSchema = z.object({
  category: z.enum(["planet_line", "angle", "planet_angle", "paran", "houses", "planet", "sign", "foundations", "lunation"]).optional(),
  triggerKey: z.string().min(1).optional(),
  title: z.string().min(1).optional(),
  contentJson: z.unknown().optional(),
  tags: z.unknown().optional(),
});

// PATCH /api/macros/[id] — update a macro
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
  const parsed = PatchMacroSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request body", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  try {
    const macro = await prisma.macro.update({
      where: { id, userId },
      data: parsed.data as Record<string, unknown>,
    });
    return NextResponse.json(macro);
  } catch (err: unknown) {
    if (
      typeof err === "object" &&
      err !== null &&
      (err as { code?: string }).code === "P2025"
    ) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    throw err;
  }
}

// DELETE /api/macros/[id] — delete a macro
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

  const macro = await prisma.macro.findUnique({ where: { id, userId } });
  if (!macro) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.macro.delete({ where: { id, userId } });
  return NextResponse.json({ deleted: true });
}
