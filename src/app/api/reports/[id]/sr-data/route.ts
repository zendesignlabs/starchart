import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { data: session } = await auth.getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const report = await prisma.report.findFirst({
    where: { id, userId: session.user.id },
    include: {
      solarReturnChart: true,
      person: { select: { id: true, chartData: true } },
    },
  });

  if (!report || !report.solarReturnChart) {
    return NextResponse.json({ error: "SR chart not found" }, { status: 404 });
  }

  return NextResponse.json({
    srChartData: report.solarReturnChart.chartData,
    srReturnDateUTC: report.solarReturnChart.returnDatetime.toISOString(),
    srReturnLat: report.solarReturnChart.locationLat,
    srReturnLng: report.solarReturnChart.locationLng,
    srReturnLocationLabel: report.solarReturnChart.locationLabel,
    srReturnYear: report.solarReturnChart.returnYear,
    natalChartData: report.person.chartData,
  });
}
