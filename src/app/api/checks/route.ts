import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { loadPortfolio } from "@/lib/portfolio-data";

// Checks depend on today's date and live data: never cache.
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const propertyId = req.nextUrl.searchParams.get("property_id");
  const result = loadPortfolio(getDb(), propertyId);
  if (propertyId && result.metrics.length === 0) {
    return NextResponse.json({ error: "Property not found" }, { status: 404 });
  }
  return NextResponse.json(result);
}
