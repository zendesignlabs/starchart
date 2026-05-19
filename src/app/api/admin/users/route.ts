import { requireAdmin } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const limit = parseInt(req.nextUrl.searchParams.get("limit") ?? "50");
  const offset = parseInt(req.nextUrl.searchParams.get("offset") ?? "0");

  try {
    const users = await prisma.$queryRawUnsafe<
      { id: string; name: string | null; email: string | null; role: string | null; createdAt: Date }[]
    >(
      `SELECT id, name, email, role, "createdAt"
       FROM neon_auth."user"
       ORDER BY "createdAt" DESC
       LIMIT $1 OFFSET $2`,
      limit,
      offset
    );

    const countResult = await prisma.$queryRawUnsafe<{ count: bigint }[]>(
      `SELECT COUNT(*) as count FROM neon_auth."user"`
    );
    const total = Number(countResult[0]?.count ?? 0);

    return NextResponse.json({ users, total });
  } catch (error) {
    console.error("[admin/users] error:", error);
    return NextResponse.json({ error: "Failed to list users" }, { status: 500 });
  }
}
