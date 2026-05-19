import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export async function POST(_req: NextRequest) {
  // NOTE: during impersonation, the session is the impersonated user's session.
  // session.impersonatedBy contains the admin's userId.
  // We use auth.getSession() directly here, not requireAdmin().
  const { auth } = await import("@/lib/auth/server");
  const { data: rawSession } = await auth.getSession();
  // Cast to include impersonatedBy — runtime has this field but TS types don't
  const session = rawSession as typeof rawSession & { impersonatedBy?: string };
  if (!session || !session.impersonatedBy) {
    return NextResponse.json({ error: "Not impersonating" }, { status: 400 });
  }

  await prisma.activityLog.create({
    data: {
      actorId: session.impersonatedBy, // The admin who started impersonation
      action: "impersonate_stop",
      targetId: session.user.id, // The user being impersonated
    },
  });

  return NextResponse.json({ ok: true });
}
