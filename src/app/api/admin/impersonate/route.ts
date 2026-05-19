import { requireAdmin } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { userId, reason } = await req.json();
  if (!userId || typeof userId !== "string") {
    return NextResponse.json({ error: "userId is required" }, { status: 400 });
  }

  await prisma.activityLog.create({
    data: {
      actorId: session.user.id,
      action: "impersonate_start",
      targetId: userId,
      reason: reason ?? null,
    },
  });

  return NextResponse.json({ ok: true });
}
