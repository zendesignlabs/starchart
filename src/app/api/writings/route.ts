import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth/server";

// GET /api/writings — list all writings ordered by updatedAt desc
export async function GET(_request: NextRequest) {
  const { data: session } = await auth.getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const userId = session.user.id;

  const writings = await prisma.writing.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json(writings);
}

// POST /api/writings — create a new writing with defaults
export async function POST(_request: NextRequest) {
  const { data: session } = await auth.getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const userId = session.user.id;

  const writing = await prisma.writing.create({
    data: {
      userId,
      title: "Untitled Writing",
      contentJson: { type: "doc", content: [] },
      chartContextsJson: [],
    },
  });

  return NextResponse.json(writing, { status: 201 });
}
