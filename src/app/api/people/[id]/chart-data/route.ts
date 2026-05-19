import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth/server";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { data: session } = await auth.getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = session.user.id;

  const { id } = await params;

  const person = await prisma.person.findUnique({
    where: { id, userId },
    select: { chartData: true },
  });

  if (!person) {
    return NextResponse.json({ error: "Person not found" }, { status: 404 });
  }

  if (!person.chartData) {
    return NextResponse.json({ error: "Chart not calculated" }, { status: 404 });
  }

  return NextResponse.json(person.chartData);
}
