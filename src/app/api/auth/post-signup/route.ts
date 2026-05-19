import { auth } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const { data: session } = await auth.getSession();
  if (!session) {
    return NextResponse.json({ error: "No session" }, { status: 401 });
  }

  // Check if admin bootstrap already done (race condition guard)
  const bootstrapDone = await prisma.appConfig.findUnique({
    where: { key: "admin_bootstrap_done" },
  });

  if (bootstrapDone) {
    return NextResponse.json({ promoted: false });
  }

  // Atomically set bootstrap flag — if another request already set it, upsert won't fail
  // but we check again after setting
  try {
    await prisma.appConfig.create({
      data: { key: "admin_bootstrap_done", value: "true", updatedBy: session.user.id },
    });
  } catch {
    // Key already exists — another signup beat us to it
    return NextResponse.json({ promoted: false });
  }

  // Promote this user to admin via raw SQL on neon_auth schema
  // The neon_auth.user table has a "role" column managed by Better Auth admin plugin
  // Use Prisma executeRaw to set it directly (bypasses admin SDK auth requirement)
  await prisma.$executeRaw`
    UPDATE "neon_auth"."user"
    SET "role" = 'admin'
    WHERE "id" = ${session.user.id}
  `;

  // Log the promotion
  await prisma.activityLog.create({
    data: {
      actorId: session.user.id,
      action: "admin_bootstrap",
      targetId: session.user.id,
      reason: "First registered user auto-promoted to admin",
    },
  });

  // Consume the invite token if one was provided
  const body = await req.json().catch(() => ({}));
  const { inviteToken } = body as { inviteToken?: string };
  if (inviteToken) {
    await prisma.inviteToken.updateMany({
      where: { token: inviteToken, usedAt: null },
      data: { usedAt: new Date() },
    });
  }

  return NextResponse.json({ promoted: true });
}
