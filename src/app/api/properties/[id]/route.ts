import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();
  const property = db.prepare("SELECT * FROM properties WHERE id = ?").get(id);
  if (!property) {
    return NextResponse.json({ error: "Property not found" }, { status: 404 });
  }

  const leases = db.prepare("SELECT * FROM leases WHERE property_id = ? ORDER BY lease_start DESC").all(id);
  const expenses = db.prepare("SELECT * FROM expenses WHERE property_id = ? ORDER BY date DESC").all(id);
  const insurance = db.prepare("SELECT * FROM insurance_certificates WHERE property_id = ? ORDER BY expiration_date ASC").all(id);

  return NextResponse.json({ property, leases, expenses, insurance });
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();
  const body = await req.json();

  db.prepare(`
    UPDATE properties SET
      name = COALESCE(?, name),
      address = COALESCE(?, address),
      city = COALESCE(?, city),
      state = COALESCE(?, state),
      zip = COALESCE(?, zip),
      property_type = COALESCE(?, property_type),
      units = COALESCE(?, units),
      purchase_price = ?,
      purchase_date = ?,
      square_footage = ?,
      year_built = ?,
      notes = ?,
      updated_at = datetime('now')
    WHERE id = ?
  `).run(
    body.name, body.address, body.city, body.state, body.zip,
    body.property_type, body.units,
    body.purchase_price ?? null, body.purchase_date ?? null,
    body.square_footage ?? null, body.year_built ?? null,
    body.notes ?? null, id
  );

  const property = db.prepare("SELECT * FROM properties WHERE id = ?").get(id);
  return NextResponse.json(property);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();
  db.prepare("DELETE FROM properties WHERE id = ?").run(id);
  return NextResponse.json({ success: true });
}
