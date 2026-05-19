import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth/server";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const createPersonSchema = z.object({
  name: z.string().min(1, "Name is required"),
  birthDatetime: z.string().min(1, "Birth datetime is required"),
  birthTimezone: z.string().min(1, "Birth timezone is required"),
  birthLat: z.number({ error: "Birth latitude is required" }),
  birthLng: z.number({ error: "Birth longitude is required" }),
  birthPlace: z.string().min(1, "Birth place is required"),
  notes: z.string().optional(),
});

export async function GET(request: NextRequest) {
  const { data: session } = await auth.getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = session.user.id;

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search");

  const people = await prisma.person.findMany({
    where: search
      ? { userId, name: { contains: search, mode: "insensitive" } }
      : { userId },
    include: { _count: { select: { reports: true } } },
    orderBy: { name: "asc" },
  });

  return NextResponse.json(people);
}

export async function POST(request: NextRequest) {
  const { data: session } = await auth.getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = session.user.id;

  const body = await request.json();
  const parsed = createPersonSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const { birthDatetime, birthTimezone, ...rest } = parsed.data;

  const person = await prisma.person.create({
    data: {
      ...rest,
      birthDatetime: new Date(birthDatetime),
      birthTimezone,
      userId,
    },
  });

  // Auto-calculate chart and parans in the background
  const serviceUrl = process.env.EPHEMERIS_SERVICE_URL;
  const apiKey = process.env.EPHEMERIS_API_KEY ?? "";
  if (serviceUrl) {
    const birthUTC = new Date(birthDatetime).toISOString();
    const ephBody = JSON.stringify({
      birthUTC,
      lat: rest.birthLat,
      lng: rest.birthLng,
    });
    const headers = { "Content-Type": "application/json", "x-api-key": apiKey };

    // Fire both calculations in parallel, don't block the response
    Promise.all([
      fetch(`${serviceUrl}/chart`, { method: "POST", headers, body: ephBody })
        .then((r) => r.ok ? r.json() : null)
        .then((chartData) => chartData && prisma.person.update({ where: { id: person.id }, data: { chartData } })),
      fetch(`${serviceUrl}/parans`, {
        method: "POST",
        headers,
        body: JSON.stringify({ birthUTC, lat: rest.birthLat, lng: rest.birthLng, orbDeg: 1.0, latLimit: 66.5 }),
      })
        .then((r) => r.ok ? r.json() : null)
        .then((paranData) => paranData && prisma.person.update({ where: { id: person.id }, data: { paranData } })),
    ]).catch(() => { /* silently ignore — calculations can be retried manually */ });
  }

  return NextResponse.json(person, { status: 201 });
}
