import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";
import { Editor } from "@/components/editor/Editor";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function ReportPage({ params }: Props) {
  const { id } = await params;
  const { data: session } = await auth.getSession();
  if (!session) redirect("/login");

  const report = await prisma.report.findUnique({
    where: { id, userId: session.user.id },
    include: {
      person: { select: { id: true, name: true, birthDatetime: true, birthTimezone: true, birthPlace: true } },
    },
  });

  if (!report) {
    notFound();
  }

  return (
    <div className="h-full">
      <Editor
        reportId={report.id}
        initialContent={report.contentJson}
        initialUpdatedAt={report.updatedAt.toISOString()}
        personName={report.person.name}
        personId={report.person.id}
        reportTitle={report.title}
        initialReportContext={report.reportContext ?? ""}
        reportType={report.reportType as "NATAL" | "RELOCATION" | "SOLAR_RETURN"}
        locationName={report.locationName ?? undefined}
        locationLat={report.locationLat ?? undefined}
        locationLng={report.locationLng ?? undefined}
        birthDatetime={report.person.birthDatetime.toISOString()}
        birthTimezone={report.person.birthTimezone}
        birthPlace={report.person.birthPlace}
      />
    </div>
  );
}
