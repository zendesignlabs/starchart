import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth/server";

const VALID_CATEGORIES = ["planet_line", "angle", "planet_angle", "paran", "houses", "planet", "sign", "foundations", "lunation"] as const;

const ImportMacroSchema = z.object({
  category: z.enum(VALID_CATEGORIES),
  triggerKey: z.string().min(1),
  title: z.string().min(1),
  contentJson: z.unknown().optional(),
  tags: z.unknown().optional(),
  // Accept but ignore defunct fields from old exports
  layout: z.unknown().optional(),
  images: z.unknown().optional(),
});

const ImportPayloadSchema = z.object({
  macros: z.array(z.unknown()),
});

export async function POST(request: NextRequest) {
  const { data: session } = await auth.getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const payloadParsed = ImportPayloadSchema.safeParse(body);
  if (!payloadParsed.success) {
    return NextResponse.json({ error: "Missing Library entries array" }, { status: 400 });
  }

  let created = 0;
  let skipped = 0;
  const errors: Array<{ triggerKey: string; reason: string }> = [];

  for (const raw of payloadParsed.data.macros) {
    const parsed = ImportMacroSchema.safeParse(raw);
    if (!parsed.success) {
      const tk = (raw as Record<string, unknown>)?.triggerKey ?? "unknown";
      errors.push({ triggerKey: String(tk), reason: "Invalid macro data" });
      continue;
    }

    const { category, triggerKey, title, contentJson, tags } = parsed.data;

    const existing = await prisma.macro.findFirst({
      where: { triggerKey, userId },
    });

    if (existing) {
      skipped++;
      continue;
    }

    await prisma.macro.create({
      data: {
        userId,
        category,
        triggerKey,
        title,
        ...(contentJson != null ? { contentJson } : {}),
        ...(tags != null ? { tags } : {}),
      },
    });
    created++;
  }

  return NextResponse.json({ created, skipped, errors });
}
