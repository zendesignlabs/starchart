import { requireAdmin } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";
import { generateInviteToken, getInviteExpiry, validateInviteToken } from "@/lib/invite";
import { NextRequest, NextResponse } from "next/server";

// GET /api/invite?token=X — validate invite token (unauthenticated — login page calls this)
export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token");
  if (!token) {
    return NextResponse.json({ error: "Token parameter required" }, { status: 400 });
  }
  const record = await validateInviteToken(token);
  if (!record) {
    return NextResponse.json({ valid: false });
  }
  return NextResponse.json({ valid: true, email: record.email });
}

// POST /api/invite — admin approves waitlist entry, creates invite token
export async function POST(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { waitlistEntryId, email } = await req.json();
  if (!email || typeof email !== "string") {
    return NextResponse.json({ error: "Email is required" }, { status: 400 });
  }
  const token = generateInviteToken();
  const invite = await prisma.inviteToken.create({
    data: {
      token,
      email: email.trim().toLowerCase(),
      waitlistEntryId: waitlistEntryId ?? null,
      expiresAt: getInviteExpiry(),
      createdBy: session.user.id,
    },
  });
  return NextResponse.json(
    { id: invite.id, token: invite.token, email: invite.email, expiresAt: invite.expiresAt },
    { status: 201 }
  );
}
