import { NextRequest, NextResponse } from "next/server";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const tzlookup = require("tz-lookup") as (lat: number, lng: number) => string;

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const lat = parseFloat(searchParams.get("lat") ?? "");
  const lng = parseFloat(searchParams.get("lng") ?? "");

  if (isNaN(lat) || isNaN(lng)) {
    return NextResponse.json({ error: "lat and lng required" }, { status: 400 });
  }

  try {
    const timezone = tzlookup(lat, lng);
    return NextResponse.json({ timezone: timezone || "UTC" });
  } catch {
    return NextResponse.json({ timezone: "UTC" });
  }
}
