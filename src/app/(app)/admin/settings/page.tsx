export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";
import SettingsClient from "./SettingsClient";

export default async function SettingsPage() {
  const { data: session } = await auth.getSession();
  if (!session) redirect("/login");

  const userId = session.user.id;
  const profile = await prisma.practitionerProfile.findUnique({
    where: { userId },
  });

  // Serialize dates to ISO strings + Decimal to string before passing to client
  // (Prisma 7 returns Decimal as a Decimal.js instance; client-component boundary
  // requires plain serializable values per project convention)
  const serializedProfile = profile
    ? {
        ...profile,
        ghostAdminApiKeyCiphertext: undefined,
        ghostAdminApiKeyConfigured: Boolean(profile.ghostAdminApiKeyCiphertext),
        createdAt: profile.createdAt.toISOString(),
        updatedAt: profile.updatedAt.toISOString(),
        // Phase 9 — Decimal → string (DefaultsForm coerces back via Number())
        defaultOrb: profile.defaultOrb !== null ? profile.defaultOrb.toString() : null,
        // animationTickSpeed is TEXT in DB; PATCH zod restricts writes to the
        // 3-value union, so the runtime invariant holds. Narrow at boundary.
        animationTickSpeed: profile.animationTickSpeed as "1h" | "1d" | "1w" | null,
      }
    : null;

  return <SettingsClient initialProfile={serializedProfile} />;
}
