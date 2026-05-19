import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";

export function generateInviteToken(): string {
  return randomBytes(32).toString("hex");
}

export function getInviteExpiry(): Date {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  return d;
}

export async function validateInviteToken(token: string) {
  const record = await prisma.inviteToken.findUnique({
    where: { token },
  });
  if (!record) return null;
  if (record.usedAt) return null;
  if (record.expiresAt < new Date()) return null;
  return record;
}
