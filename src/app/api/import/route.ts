import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const { data: session } = await auth.getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = session.user.id;

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const results = {
    people: { created: 0, skipped: 0 },
    reports: { created: 0, skipped: 0 },
    writings: { created: 0, skipped: 0 },
    macros: { created: 0, skipped: 0 },
    profile: { updated: false },
  };

  // Map old person IDs to new ones (for report FK remapping)
  const personIdMap = new Map<string, string>();

  // 1. Import people
  const people = Array.isArray(body.people) ? body.people : [];
  for (const p of people) {
    if (!p.name || !p.birthDatetime) {
      results.people.skipped++;
      continue;
    }
    try {
      const person = await prisma.person.create({
        data: {
          userId,
          name: p.name,
          birthDatetime: new Date(p.birthDatetime),
          birthTimezone: p.birthTimezone ?? "UTC",
          birthLat: p.birthLat ?? 0,
          birthLng: p.birthLng ?? 0,
          birthPlace: p.birthPlace ?? "",
          notes: p.notes ?? null,
          chartData: p.chartData ?? null,
          paranData: p.paranData ?? null,
        },
      });
      if (p.id) personIdMap.set(p.id, person.id);
      results.people.created++;
    } catch {
      results.people.skipped++;
    }
  }

  // 2. Import reports (need person ID remapping)
  const reports = Array.isArray(body.reports) ? body.reports : [];
  for (const r of reports) {
    if (!r.title || !r.personId) {
      results.reports.skipped++;
      continue;
    }
    const newPersonId = personIdMap.get(r.personId);
    if (!newPersonId) {
      results.reports.skipped++;
      continue;
    }
    try {
      await prisma.report.create({
        data: {
          userId,
          personId: newPersonId,
          title: r.title,
          contentJson: r.contentJson ?? {},
          status: "DRAFT", // Always import as draft
          reportType: r.reportType ?? "RELOCATION",
          locationName: r.locationName ?? null,
          locationLat: r.locationLat ?? null,
          locationLng: r.locationLng ?? null,
          reportContext: r.reportContext ?? null,
        },
      });
      results.reports.created++;
    } catch {
      results.reports.skipped++;
    }
  }

  // 3. Import writings
  const writings = Array.isArray(body.writings) ? body.writings : [];
  for (const w of writings) {
    try {
      await prisma.writing.create({
        data: {
          userId,
          title: w.title ?? "Untitled Writing",
          contentJson: w.contentJson ?? {},
          chartContextsJson: w.chartContextsJson ?? [],
          status: "DRAFT",
        },
      });
      results.writings.created++;
    } catch {
      results.writings.skipped++;
    }
  }

  // 4. Import macros (skip duplicates by triggerKey)
  const macros = Array.isArray(body.macros) ? body.macros : [];
  for (const m of macros) {
    if (!m.triggerKey || !m.category) {
      results.macros.skipped++;
      continue;
    }
    try {
      await prisma.macro.create({
        data: {
          userId,
          category: m.category,
          triggerKey: m.triggerKey,
          title: m.title ?? m.triggerKey,
          contentJson: m.contentJson ?? {},
          tags: m.tags ?? {},
        },
      });
      results.macros.created++;
    } catch {
      // Unique constraint violation (duplicate triggerKey) or other error
      results.macros.skipped++;
    }
  }

  // 5. Import profile (upsert)
  if (body.profile && typeof body.profile === "object") {
    const p = body.profile as Record<string, unknown>;
    try {
      await prisma.practitionerProfile.upsert({
        where: { userId },
        create: {
          userId,
          name: (p.name as string) ?? "",
          practiceName: (p.practiceName as string) ?? "",
          website: (p.website as string) ?? "",
          signatureText: (p.signatureText as string) ?? "",
          defaultMapStyle: (p.defaultMapStyle as string) ?? "dataviz-dark",
          pdfPageSize: (p.pdfPageSize as string) ?? "A4",
        },
        update: {
          name: (p.name as string) ?? "",
          practiceName: (p.practiceName as string) ?? "",
          website: (p.website as string) ?? "",
          signatureText: (p.signatureText as string) ?? "",
          defaultMapStyle: (p.defaultMapStyle as string) ?? "dataviz-dark",
          pdfPageSize: (p.pdfPageSize as string) ?? "A4",
        },
      });
      results.profile.updated = true;
    } catch {
      // Profile import failed — non-fatal
    }
  }

  return NextResponse.json(results);
}
