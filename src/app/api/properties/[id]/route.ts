import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { num, date, text, usage, ownership } from "@/lib/portfolio-data";

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { id } = params;
  const db = getDb();
  const property = db.prepare("SELECT * FROM properties WHERE id = ?").get(id);
  if (!property) {
    return NextResponse.json({ error: "Property not found" }, { status: 404 });
  }

  const leases = db.prepare("SELECT * FROM leases WHERE property_id = ? ORDER BY lease_start DESC").all(id);
  const expenses = db.prepare("SELECT * FROM expenses WHERE property_id = ? ORDER BY date DESC").all(id);
  const insurance = db.prepare("SELECT * FROM insurance_certificates WHERE property_id = ? ORDER BY expiration_date ASC").all(id);
  const loans = db.prepare("SELECT * FROM loans WHERE property_id = ? ORDER BY maturity_date ASC").all(id);
  const valuations = db.prepare("SELECT * FROM valuations WHERE property_id = ? ORDER BY as_of DESC, created_at DESC").all(id);

  return NextResponse.json({ property, leases, expenses, insurance, loans, valuations });
}

export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { id } = params;
  const db = getDb();
  const existing = db.prepare("SELECT id FROM properties WHERE id = ?").get(id);
  if (!existing) {
    return NextResponse.json({ error: "Property not found" }, { status: 404 });
  }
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
      usage = ?,
      ownership_percentage = ?,
      entity_name = ?,
      annual_property_tax = ?,
      next_tax_due_date = ?,
      hoa_monthly = ?,
      updated_at = datetime('now')
    WHERE id = ?
  `).run(
    text(body.name), text(body.address), text(body.city), text(body.state), text(body.zip),
    text(body.property_type), num(body.units),
    num(body.purchase_price), date(body.purchase_date),
    num(body.square_footage), num(body.year_built),
    text(body.notes),
    usage(body.usage), ownership(body.ownership_percentage), text(body.entity_name),
    num(body.annual_property_tax), date(body.next_tax_due_date), num(body.hoa_monthly),
    id
  );

  const property = db.prepare("SELECT * FROM properties WHERE id = ?").get(id);
  return NextResponse.json(property);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { id } = params;
  const db = getDb();
  db.prepare("DELETE FROM properties WHERE id = ?").run(id);
  return NextResponse.json({ success: true });
}
