import { requireAdmin } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

// DELETE /api/invite/[id] — admin revokes an invite
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  await prisma.inviteToken.delete({ where: { id } });

  await prisma.activityLog.create({
    data: {
      actorId: session.user.id,
      action: "invite_revoked",
      targetId: id,
    },
  });

  return NextResponse.json({ ok: true });
}
