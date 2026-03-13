import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { v4 as uuid } from "uuid";

export async function POST(request: NextRequest) {
  const db = getDb();
  const body = await request.json();
  const id = uuid();

  // Check if relationship already exists
  const existing = db.prepare(
    "SELECT id FROM investor_properties WHERE investor_id = ? AND property_id = ?"
  ).get(body.investor_id, body.property_id);

  if (existing) {
    return NextResponse.json({ error: "Relationship already exists" }, { status: 409 });
  }

  db.prepare(`
    INSERT INTO investor_properties (id, investor_id, property_id, operating_agreement_id, ownership_percentage, investment_amount, role, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, body.investor_id, body.property_id, body.operating_agreement_id || null, body.ownership_percentage || 0, body.investment_amount || 0, body.role || 'member', body.notes || null);

  const rel = db.prepare("SELECT * FROM investor_properties WHERE id = ?").get(id);
  return NextResponse.json(rel, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  const db = getDb();
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  db.prepare("DELETE FROM investor_properties WHERE id = ?").run(id);
  return NextResponse.json({ success: true });
}
