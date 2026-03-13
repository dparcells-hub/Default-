import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(_request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const db = getDb();
    const vendor = db.prepare("SELECT * FROM vendors WHERE id = ?").get(params.id);
    if (!vendor) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json(vendor);
  } catch (error) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const db = getDb();
    const body = await request.json();

    db.prepare(`
      UPDATE vendors SET
        name = ?, contact_name = ?, email = ?, phone = ?,
        address = ?, city = ?, state = ?, zip = ?,
        category = ?, notes = ?, status = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(body.name, body.contact_name || null, body.email || null, body.phone || null, body.address || null, body.city || null, body.state || null, body.zip || null, body.category || 'general', body.notes || null, body.status || 'active', params.id);

    const vendor = db.prepare("SELECT * FROM vendors WHERE id = ?").get(params.id);
    if (!vendor) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json(vendor);
  } catch (error) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const db = getDb();
    db.prepare("DELETE FROM vendors WHERE id = ?").run(params.id);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
