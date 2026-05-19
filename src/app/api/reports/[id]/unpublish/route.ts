import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth/server";
import { NextRequest, NextResponse } from "next/server";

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

  // Verify ownership before unpublishing — return 404 to avoid revealing cross-tenant resource existence
  const report = await prisma.report.findUnique({ where: { id, userId } });
  if (!report) {
    return NextResponse.json({ error: "Report not found" }, { status: 404 });
  }

  try {
    await prisma.report.update({
      where: { id, userId },
      data: { status: "DRAFT", shareToken: null },
    });

    return NextResponse.json({ status: "DRAFT" });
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
