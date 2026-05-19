import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth/server";
import { NextRequest, NextResponse } from "next/server";
import { parseSFcht } from "@/lib/sfcht-parser";

function utcOffsetToIANA(offsetHours: number): string {
  const offsetMinutes = Math.round(offsetHours * 60);
  const map: Record<number, string> = {
    0: "UTC",
    [-300]: "America/New_York",
    [-360]: "America/Chicago",
    [-420]: "America/Denver",
    [-480]: "America/Los_Angeles",
    60: "Europe/London",
    120: "Europe/Paris",
    [-600]: "Pacific/Honolulu",
    330: "Asia/Kolkata",
    480: "Asia/Singapore",
    540: "Asia/Tokyo",
    600: "Australia/Sydney",
    720: "Pacific/Auckland",
  };
  return map[offsetMinutes] ?? "UTC";
}

export async function POST(request: NextRequest) {
  const { data: session } = await auth.getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = session.user.id;

  const formData = await request.formData();
  const files = formData.getAll("files") as File[];

  let created = 0;
  let updated = 0;
  const errors: Array<{ filename: string; reason: string }> = [];

  const serviceUrl = process.env.EPHEMERIS_SERVICE_URL;
  const apiKey = process.env.EPHEMERIS_API_KEY ?? "";
  const ephHeaders = { "Content-Type": "application/json", "x-api-key": apiKey };

  function triggerCalculations(personId: string, birthUTC: string, lat: number, lng: number) {
    if (!serviceUrl) return;
    const body = JSON.stringify({ birthUTC, lat, lng });
    Promise.all([
      fetch(`${serviceUrl}/chart`, { method: "POST", headers: ephHeaders, body })
        .then((r) => r.ok ? r.json() : null)
        .then((chartData) => chartData && prisma.person.update({ where: { id: personId }, data: { chartData } })),
      fetch(`${serviceUrl}/parans`, {
        method: "POST", headers: ephHeaders,
        body: JSON.stringify({ birthUTC, lat, lng, orbDeg: 1.0, latLimit: 66.5 }),
      })
        .then((r) => r.ok ? r.json() : null)
        .then((paranData) => paranData && prisma.person.update({ where: { id: personId }, data: { paranData } })),
    ]).catch(() => {});
  }

  for (const file of files) {
    const buffer = Buffer.from(await file.arrayBuffer());
    const records = parseSFcht(buffer);

    if (records.length === 0) {
      errors.push({ filename: file.name, reason: "Could not parse file" });
      continue;
    }

    for (const record of records) {
      try {
        // Skip records with garbled data (non-natal chart types in the SFcht file
        // have different binary layouts and parse as garbage)
        const alphaName = record.name.replace(/[^a-zA-Z\s]/g, "").trim();
        const [yr, mo, dy] = record.birthDate.split("-").map(Number);
        if (alphaName.length < 2 || yr < 1800 || yr > 2100 || mo < 1 || mo > 12 || dy < 1 || dy > 31) {
          continue; // silently skip garbage records
        }
        const [hr, mn] = record.birthTime.split(":").map(Number);
        const asIfUtcMs = Date.UTC(yr, mo - 1, dy, hr, mn, 0);
        const birthDatetime = new Date(asIfUtcMs - record.utcOffsetHours * 3600000);

        const birthData = {
          birthDatetime,
          birthTimezone: utcOffsetToIANA(record.utcOffsetHours),
          birthLat: record.birthLat,
          birthLng: record.birthLng,
          birthPlace: record.birthPlace,
        };

        // Only match existing records owned by this user
        const existing = await prisma.person.findFirst({
          where: { userId, name: { equals: record.name, mode: "insensitive" } },
        });

        if (existing) {
          await prisma.person.update({
            where: { id: existing.id },
            data: birthData,
          });
          triggerCalculations(existing.id, birthDatetime.toISOString(), record.birthLat, record.birthLng);
          updated++;
        } else {
          const person = await prisma.person.create({
            data: { name: record.name, ...birthData, userId },
          });
          triggerCalculations(person.id, birthDatetime.toISOString(), record.birthLat, record.birthLng);
          created++;
        }
      } catch (err) {
        errors.push({ filename: file.name, reason: `${record.name}: ${String(err)}` });
      }
    }
  }

  return NextResponse.json({ created, updated, errors });
}
