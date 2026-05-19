import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth/server";

// GET /api/macros — list all macros ordered by updatedAt desc, with optional ?search= filter
export async function GET(request: NextRequest) {
  const { data: session } = await auth.getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const search = request.nextUrl.searchParams.get("search");

  const macros = await prisma.macro.findMany({
    orderBy: { updatedAt: "desc" },
    where: {
      userId,
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: "insensitive" } },
              { triggerKey: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
  });

  return NextResponse.json(macros);
}

const CreateMacroSchema = z.object({
  category: z.enum(["planet_line", "angle", "planet_angle", "paran", "houses", "planet", "sign", "foundations", "lunation"]),
  triggerKey: z.string().min(1),
  title: z.string().min(1),
  contentJson: z.unknown().optional(),
  tags: z.unknown().optional(),
});

// POST /api/macros — create a macro
export async function POST(request: NextRequest) {
  const { data: session } = await auth.getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const body = await request.json();
  const parsed = CreateMacroSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request body", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const { category, triggerKey, title, contentJson, tags } = parsed.data;

  const macro = await prisma.macro.create({
    data: {
      userId,
      category,
      triggerKey,
      title,
      ...(contentJson != null ? { contentJson } : {}),
      ...(tags != null ? { tags } : {}),
    },
  });

  return NextResponse.json(macro, { status: 201 });
}
