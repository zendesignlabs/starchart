import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth/server";

export async function GET(request: NextRequest) {
  const { data: session } = await auth.getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = session.user.id;

  const type = request.nextUrl.searchParams.get("type");
  const date = new Date().toISOString().split("T")[0];
  const exportedAt = new Date().toISOString();

  let data: unknown;
  let filename: string;

  switch (type) {
    case "people": {
      const people = await prisma.person.findMany({ where: { userId }, orderBy: { name: "asc" } });
      data = { exportedAt, people };
      filename = `starchart-people-${date}.json`;
      break;
    }
    case "reports": {
      const reports = await prisma.report.findMany({ where: { userId }, orderBy: { createdAt: "asc" } });
      data = { exportedAt, reports };
      filename = `starchart-reports-${date}.json`;
      break;
    }
    case "writings": {
      const writings = await prisma.writing.findMany({ where: { userId }, orderBy: { createdAt: "asc" } });
      data = { exportedAt, writings };
      filename = `starchart-writings-${date}.json`;
      break;
    }
    case "macros": {
      const rawMacros = await prisma.macro.findMany({ where: { userId }, orderBy: { createdAt: "asc" } });
      const macros = rawMacros.map(({ layout, images, ...rest }) => rest);
      data = { exportedAt, macros };
      filename = `starchart-macros-${date}.json`;
      break;
    }
    case "profile": {
      const profile = await prisma.practitionerProfile.findUnique({ where: { userId } });
      data = { exportedAt, profile };
      filename = `starchart-profile-${date}.json`;
      break;
    }
    default: {
      // Full export — scoped to authenticated user's data only
      const [people, reports, writings, rawMacros, profile] = await Promise.all([
        prisma.person.findMany({ where: { userId }, orderBy: { name: "asc" } }),
        prisma.report.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }),
        prisma.writing.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }),
        prisma.macro.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }),
        prisma.practitionerProfile.findUnique({ where: { userId } }),
      ]);
      const macros = rawMacros.map(({ layout, images, ...rest }) => rest);
      data = { exportedAt, profile, people, reports, writings, macros };
      filename = `starchart-export-${date}.json`;
      break;
    }
  }

  const payload = JSON.stringify(data, null, 2);
  return new Response(payload, {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
