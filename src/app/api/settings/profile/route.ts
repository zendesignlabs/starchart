import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth/server";
import { encryptSecret } from "@/lib/server/secretBox";

const CardId = z.enum(['sky-now', 'lunation-cycle', 'active-aspects', 'upcoming-markers']);

const DashboardPreferences = z.object({
  hidden: z.array(CardId).optional(),
  cardConfigs: z.record(
    CardId,
    z.object({
      orb: z.number().optional(),
      includeMinors: z.boolean().optional(),
      planets: z.array(z.string()).optional(),
      horizonDays: z.number().optional(),
      types: z.array(z.string()).optional(),
    }).strict().optional()
  ).optional(),
}).strict();

const ProfileSchema = z.object({
  name: z.string().optional(),
  practiceName: z.string().optional(),
  website: z.string().optional(),
  signatureText: z.string().optional(),
  defaultMapStyle: z.string().optional(),
  pdfPageSize: z.enum(["A4", "Letter"]).optional(),
  defaultTransitLat: z.number().nullable().optional(),
  defaultTransitLng: z.number().nullable().optional(),
  defaultTransitName: z.string().nullable().optional(),
  // Phase 9 — Dashboard defaults (SET-01..03 + DASH-09 persistence)
  defaultOrb: z.number().min(0).max(10).optional(),
  animationTickSpeed: z.enum(["1h", "1d", "1w"]).optional(),
  defaultMinorAspects: z.boolean().optional(),
  dashboardPreferences: DashboardPreferences.optional(),
  ghostUrl: z.string().url().or(z.literal("")).nullable().optional(),
  ghostAdminApiKey: z.string().nullable().optional(),
  ghostDisconnect: z.boolean().optional(),
});

function serializeProfile<T extends { ghostAdminApiKeyCiphertext?: string | null } | null>(profile: T) {
  if (!profile) return profile;
  const { ghostAdminApiKeyCiphertext: _secret, ...safeProfile } = profile;
  return {
    ...safeProfile,
    ghostAdminApiKeyConfigured: Boolean(_secret),
  };
}

export async function GET(_request: NextRequest) {
  const { data: session } = await auth.getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = session.user.id;
  const profile = await prisma.practitionerProfile.findUnique({
    where: { userId },
  });
  return NextResponse.json({ profile: serializeProfile(profile) });
}

export async function PATCH(request: NextRequest) {
  const { data: session } = await auth.getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = session.user.id;
  const body = await request.json();
  const parsed = ProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { ghostAdminApiKey, ghostDisconnect, ghostUrl, ...data } = parsed.data;
  const ghostData: {
    ghostUrl?: string | null;
    ghostAdminApiKeyCiphertext?: string | null;
  } = {};

  if (ghostDisconnect) {
    ghostData.ghostUrl = null;
    ghostData.ghostAdminApiKeyCiphertext = null;
  } else {
    if (ghostUrl !== undefined) {
      ghostData.ghostUrl = ghostUrl ? ghostUrl : null;
    }
    if (ghostAdminApiKey !== undefined && ghostAdminApiKey !== null && ghostAdminApiKey.trim() !== "") {
      ghostData.ghostAdminApiKeyCiphertext = encryptSecret(ghostAdminApiKey.trim());
    }
  }

  const profile = await prisma.practitionerProfile.upsert({
    where: { userId },
    create: { userId, ...data, ...ghostData },
    update: { ...data, ...ghostData },
  });
  return NextResponse.json({ profile: serializeProfile(profile) });
}
