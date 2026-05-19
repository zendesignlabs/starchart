import { requireAdmin } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export async function GET() {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const configs = await prisma.appConfig.findMany();
  const configMap = Object.fromEntries(configs.map((c) => [c.key, c.value]));
  return NextResponse.json(configMap);
}

export async function PUT(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const updates: Record<string, string> = await req.json();
  const results = await Promise.all(
    Object.entries(updates).map(([key, value]) =>
      prisma.appConfig.upsert({
        where: { key },
        update: { value, updatedBy: session.user.id },
        create: { key, value, updatedBy: session.user.id },
      })
    )
  );

  await prisma.activityLog.create({
    data: {
      actorId: session.user.id,
      action: "system_config_updated",
      metadata: updates,
    },
  });

  return NextResponse.json({ ok: true, updated: results.length });
}
