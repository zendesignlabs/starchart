import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET() {
  let dbStatus: "connected" | "error" = "error";

  try {
    await prisma.$queryRaw`SELECT 1`;
    dbStatus = "connected";
  } catch {
    dbStatus = "error";
  }

  return NextResponse.json({
    status: "ok",
    db: dbStatus,
    timestamp: new Date().toISOString(),
  });
}
