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

  const includeChartData = request.nextUrl.searchParams.get("include") === "chartData";

  const srCharts = await prisma.solarReturnChart.findMany({
    where: { personId: id, userId: session.user.id },
    select: {
      id: true,
      returnYear: true,
      returnDatetime: true,
      locationLabel: true,
      locationLat: true,
      locationLng: true,
      chartData: includeChartData,
    },
    orderBy: { returnYear: "desc" },
  });

  return NextResponse.json(srCharts);
}
