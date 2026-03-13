import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { v4 as uuid } from "uuid";

export async function GET(request: NextRequest) {
  const db = getDb();
  const investorId = request.nextUrl.searchParams.get("investor_id");
  const propertyId = request.nextUrl.searchParams.get("property_id");

  let query = `
    SELECT pi.*, p.name as property_name, i.name as investor_name
    FROM property_investors pi
    LEFT JOIN properties p ON pi.property_id = p.id
    LEFT JOIN investors i ON pi.investor_id = i.id
  `;
  const conditions: string[] = [];
  const params: string[] = [];

  if (investorId) {
    conditions.push("pi.investor_id = ?");
    params.push(investorId);
  }
  if (propertyId) {
    conditions.push("pi.property_id = ?");
    params.push(propertyId);
  }
  if (conditions.length > 0) {
    query += " WHERE " + conditions.join(" AND ");
  }
  query += " ORDER BY pi.created_at DESC";

  const results = db.prepare(query).all(...params);
  return NextResponse.json(results);
}

export async function POST(request: NextRequest) {
  const db = getDb();
  const body = await request.json();
  const id = uuid();

  // Check if relationship already exists
  const existing = db.prepare(
    "SELECT id FROM property_investors WHERE investor_id = ? AND property_id = ?"
  ).get(body.investor_id, body.property_id);

  if (existing) {
    return NextResponse.json({ error: "Relationship already exists" }, { status: 409 });
  }

  db.prepare(`
    INSERT INTO property_investors (id, investor_id, property_id, ownership_percentage, investment_amount, role, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, body.investor_id, body.property_id, body.ownership_percentage || 0, body.investment_amount || 0, body.role || 'member', body.notes || null);

  const rel = db.prepare("SELECT * FROM property_investors WHERE id = ?").get(id);
  return NextResponse.json(rel, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  const db = getDb();
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  db.prepare("DELETE FROM property_investors WHERE id = ?").run(id);
  return NextResponse.json({ success: true });
}
