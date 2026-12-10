import { NextRequest, NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { getDb } from "@/lib/db";
import { num, date, text } from "@/lib/portfolio-data";

export const dynamic = "force-dynamic";

const SOURCES = ["appraisal", "broker_opinion", "online_estimate", "tax_assessment", "estimate"];

export async function GET(req: NextRequest) {
  const db = getDb();
  const propertyId = req.nextUrl.searchParams.get("property_id");
  const rows = propertyId
    ? db.prepare("SELECT * FROM valuations WHERE property_id = ? ORDER BY as_of DESC, created_at DESC").all(propertyId)
    : db.prepare("SELECT * FROM valuations ORDER BY as_of DESC").all();
  return NextResponse.json(rows);
}

export async function POST(req: NextRequest) {
  const db = getDb();
  const body = await req.json();
  const property = db.prepare("SELECT id FROM properties WHERE id = ?").get(body.property_id);
  if (!property) return NextResponse.json({ error: "Property not found" }, { status: 400 });

  const value = num(body.value);
  const asOf = date(body.as_of);
  if (value === null || value <= 0 || !asOf) {
    return NextResponse.json({ error: "A positive value and an as-of date are required" }, { status: 400 });
  }

  const id = uuidv4();
  db.prepare("INSERT INTO valuations (id, property_id, value, as_of, source, notes) VALUES (?, ?, ?, ?, ?, ?)")
    .run(id, body.property_id, value, asOf, SOURCES.includes(String(body.source)) ? String(body.source) : "estimate", text(body.notes));

  return NextResponse.json(db.prepare("SELECT * FROM valuations WHERE id = ?").get(id), { status: 201 });
}
