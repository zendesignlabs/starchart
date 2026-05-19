import { requireAdmin } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const invites = await prisma.inviteToken.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json(invites);
}
