import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const db = getDb();
    const body = await request.json();

    db.prepare(`
      UPDATE property_investors SET
        ownership_percentage = COALESCE(?, ownership_percentage),
        investment_amount = COALESCE(?, investment_amount),
        investment_date = ?,
        role = COALESCE(?, role),
        distribution_preference = COALESCE(?, distribution_preference),
        notes = ?
      WHERE id = ?
    `).run(
      body.ownership_percentage ?? null,
      body.investment_amount ?? null,
      body.investment_date ?? null,
      body.role ?? null,
      body.distribution_preference ?? null,
      body.notes ?? null,
      id
    );

    const record = db.prepare("SELECT * FROM property_investors WHERE id = ?").get(id);
    if (!record) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json(record);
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
    db.prepare("DELETE FROM property_investors WHERE id = ?").run(id);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
