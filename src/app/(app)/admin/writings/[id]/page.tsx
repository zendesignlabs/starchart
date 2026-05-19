import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";
import { Editor } from "@/components/editor/Editor";
import type { ChartContext } from "@/types/writing";

export const dynamic = "force-dynamic";

interface WritingPageProps {
  params: Promise<{ id: string }>;
}

export default async function WritingPage({ params }: WritingPageProps) {
  const { id } = await params;
  const { data: session } = await auth.getSession();
  if (!session) redirect("/login");

  const writing = await prisma.writing.findUnique({ where: { id, userId: session.user.id } });
  if (!writing) notFound();

  // Practice location is keyed by userId (multi-tenant). The previous
  // `id: "singleton"` lookup was a pre-multi-user remnant that always
  // returned null, causing macro inserts to fall back to lat=0/lng=0.
  const profile = await prisma.practitionerProfile.findUnique({
    where: { userId: session.user.id },
    select: {
      defaultTransitLat: true,
      defaultTransitLng: true,
      defaultTransitName: true,
    },
  });

  return (
    <div className="h-full">
      <Editor
        reportId={writing.id}
        initialContent={writing.contentJson}
        initialUpdatedAt={writing.updatedAt.toISOString()}
        reportTitle={writing.title}
        mode="writing"
        writingId={writing.id}
        initialChartContexts={(writing.chartContextsJson as unknown as ChartContext[]) ?? []}
        initialShareToken={writing.shareToken}
        initialGhostPostUrl={writing.ghostPostUrl}
        defaultTransitLat={profile?.defaultTransitLat ?? null}
        defaultTransitLng={profile?.defaultTransitLng ?? null}
        defaultTransitName={profile?.defaultTransitName ?? null}
      />
    </div>
  );
}
