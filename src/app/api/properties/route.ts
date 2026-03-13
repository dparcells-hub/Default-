import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { v4 as uuidv4 } from "uuid";

export async function GET() {
  const db = getDb();
  const properties = db.prepare(`
    SELECT p.*,
      (SELECT COUNT(*) FROM leases WHERE property_id = p.id AND status = 'active') as active_leases,
      (SELECT COALESCE(SUM(monthly_rent), 0) FROM leases WHERE property_id = p.id AND status = 'active') as monthly_income
    FROM properties p
    ORDER BY p.created_at DESC
  `).all();
  return NextResponse.json(properties);
}

export async function POST(req: NextRequest) {
  try {
    const db = getDb();
    const body = await req.json();

    if (!body.name || !body.address || !body.city || !body.state || !body.zip) {
      return NextResponse.json({ error: "Missing required fields: name, address, city, state, zip" }, { status: 400 });
    }

    const id = uuidv4();

    db.prepare(`
      INSERT INTO properties (id, name, address, city, state, zip, property_type, units, purchase_price, purchase_date, square_footage, year_built, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      body.name,
      body.address,
      body.city,
      body.state,
      body.zip,
      body.property_type || "residential",
      body.units || 1,
      body.purchase_price || null,
      body.purchase_date || null,
      body.square_footage || null,
      body.year_built || null,
      body.notes || null
    );

    const property = db.prepare("SELECT * FROM properties WHERE id = ?").get(id);
    return NextResponse.json(property, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: "Failed to create property" }, { status: 500 });
  }
}
