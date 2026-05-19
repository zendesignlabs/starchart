import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";
import { NowDashboardClient } from "./NowDashboardClient";

export const dynamic = "force-dynamic";

export const metadata = { title: "Now — Starchart" };

export default async function NowPage() {
  const { data: session } = await auth.getSession();
  if (!session) redirect("/login");

  // Phase 9 fields (animationTickSpeed, defaultOrb, defaultMinorAspects,
  // dashboardPreferences) may not yet exist in the schema. Wrap select in
  // try/catch so /now resolves before Phase 9 lands; client falls back to
  // safe defaults when fields are missing.
  // TODO Phase 9: remove fallback once schema migration adds animationTickSpeed,
  //   defaultOrb, defaultMinorAspects, dashboardPreferences to PractitionerProfile.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let profile: any = null;
  try {
    profile = await (prisma.practitionerProfile.findUnique as any)({
      where: { userId: session.user.id },
      select: {
        defaultTransitLat: true,
        defaultTransitLng: true,
        defaultTransitName: true,
        // Phase 9 fields — gracefully unavailable until Phase 9 lands:
        animationTickSpeed: true,
        defaultOrb: true,
        defaultMinorAspects: true,
        dashboardPreferences: true,
      },
    });
  } catch {
    profile = await prisma.practitionerProfile.findUnique({
      where: { userId: session.user.id },
      select: {
        defaultTransitLat: true,
        defaultTransitLng: true,
        defaultTransitName: true,
      },
    });
  }

  // Convert Prisma Decimal → plain number for client-component serialization.
  // (Server components can't pass Decimal objects to client components.)
  const serializableProfile = profile
    ? {
        ...profile,
        defaultOrb:
          profile.defaultOrb != null && typeof profile.defaultOrb === "object"
            ? Number(profile.defaultOrb.toString())
            : (profile.defaultOrb ?? null),
      }
    : null;

  return (
    <>
      <h1 className="sr-only">Now Dashboard</h1>
      <NowDashboardClient
        initialProfile={serializableProfile}
        initialCursorUTC={new Date().toISOString()}
      />
    </>
  );
}
