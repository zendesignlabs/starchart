import { requireAdmin } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const limit = parseInt(req.nextUrl.searchParams.get("limit") ?? "50");
  const offset = parseInt(req.nextUrl.searchParams.get("offset") ?? "0");
  const [logs, total] = await Promise.all([
    prisma.activityLog.findMany({
      orderBy: { createdAt: "desc" },
      take: limit,
      skip: offset,
    }),
    prisma.activityLog.count(),
  ]);
  return NextResponse.json({ logs, total, limit, offset });
}
