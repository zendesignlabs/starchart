import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth/server";

// GET /api/reports — list reports, optional ?personId= filter
export async function GET(request: NextRequest) {
  const { data: session } = await auth.getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = session.user.id;

  const { searchParams } = new URL(request.url);
  const personId = searchParams.get("personId");

  const reports = await prisma.report.findMany({
    where: personId ? { userId, personId } : { userId },
    include: {
      person: { select: { id: true, name: true } },
    },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json(reports);
}

const CreateReportSchema = z.object({
  personId: z.string().min(1),
  title: z.string().min(1),
  reportType: z
    .enum(["RELOCATION", "NATAL", "SOLAR_RETURN", "TRANSIT", "SYNASTRY"])
    .optional(),
  locationName: z.string().trim().optional(),
  locationLat: z.number().finite().optional(),
  locationLng: z.number().finite().optional(),
  reportContext: z.string().optional(),
}).superRefine((data, ctx) => {
  if ((data.reportType ?? "RELOCATION") !== "RELOCATION") return;
  if (!data.locationName) {
    ctx.addIssue({ code: "custom", path: ["locationName"], message: "Relocation reports require a location." });
  }
  if (data.locationLat === undefined) {
    ctx.addIssue({ code: "custom", path: ["locationLat"], message: "Relocation reports require latitude." });
  }
  if (data.locationLng === undefined) {
    ctx.addIssue({ code: "custom", path: ["locationLng"], message: "Relocation reports require longitude." });
  }
});

// POST /api/reports — create a report
export async function POST(request: NextRequest) {
  const { data: session } = await auth.getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = session.user.id;

  const body = await request.json();
  const parsed = CreateReportSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request body", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const { personId, title, reportType, locationName, locationLat, locationLng, reportContext } =
    parsed.data;

  const person = await prisma.person.findUnique({
    where: { id: personId, userId },
    select: { id: true },
  });

  if (!person) {
    return NextResponse.json({ error: "Person not found" }, { status: 404 });
  }

  const report = await prisma.report.create({
    data: {
      personId,
      title,
      userId,
      contentJson: { type: "doc", content: [] },
      ...(reportType ? { reportType } : {}),
      ...(locationName ? { locationName } : {}),
      ...(locationLat !== undefined ? { locationLat } : {}),
      ...(locationLng !== undefined ? { locationLng } : {}),
      ...(reportContext ? { reportContext } : {}),
    },
    include: {
      person: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json(report, { status: 201 });
}
