import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const db = getDb();

    const investor = db.prepare("SELECT * FROM investors WHERE id = ?").get(id);
    if (!investor) {
      return NextResponse.json({ error: "Investor not found" }, { status: 404 });
    }

    const properties = db.prepare(`
      SELECT pi.*, p.name as property_name
      FROM property_investors pi
      JOIN properties p ON pi.property_id = p.id
      WHERE pi.investor_id = ?
    `).all(id);

    return NextResponse.json({ investor, properties });
  } catch (error) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const db = getDb();
    const body = await request.json();

    db.prepare(`
      UPDATE investors SET
        name = COALESCE(?, name),
        email = ?,
        phone = ?,
        company = ?,
        address = ?,
        city = ?,
        state = ?,
        zip = ?,
        investor_type = COALESCE(?, investor_type),
        tax_id = ?,
        notes = ?,
        status = COALESCE(?, status),
        updated_at = datetime('now')
      WHERE id = ?
    `).run(
      body.name,
      body.email ?? null,
      body.phone ?? null,
      body.company ?? null,
      body.address ?? null,
      body.city ?? null,
      body.state ?? null,
      body.zip ?? null,
      body.investor_type ?? null,
      body.tax_id ?? null,
      body.notes ?? null,
      body.status ?? null,
      id
    );

    const investor = db.prepare("SELECT * FROM investors WHERE id = ?").get(id);
    if (!investor) {
      return NextResponse.json({ error: "Investor not found" }, { status: 404 });
    }
    return NextResponse.json(investor);
  } catch (error) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const db = getDb();
    db.prepare("DELETE FROM property_investors WHERE investor_id = ?").run(id);
    db.prepare("DELETE FROM investors WHERE id = ?").run(id);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
