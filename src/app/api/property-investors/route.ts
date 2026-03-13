import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { v4 as uuidv4 } from "uuid";

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    const searchParams = request.nextUrl.searchParams;
    const propertyId = searchParams.get("property_id");
    const investorId = searchParams.get("investor_id");

    const conditions: string[] = [];
    const params: string[] = [];

    if (propertyId) {
      conditions.push("pi.property_id = ?");
      params.push(propertyId);
    }

    if (investorId) {
      conditions.push("pi.investor_id = ?");
      params.push(investorId);
    }

    let query = `
      SELECT pi.*, i.name as investor_name, p.name as property_name
      FROM property_investors pi
      JOIN investors i ON pi.investor_id = i.id
      JOIN properties p ON pi.property_id = p.id
    `;

    if (conditions.length > 0) {
      query += " WHERE " + conditions.join(" AND ");
    }

    query += " ORDER BY p.name ASC, i.name ASC";

    const records = db.prepare(query).all(...params);
    return NextResponse.json(records);
  } catch (error) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const db = getDb();
    const body = await request.json();

    if (!body.property_id || !body.investor_id) {
      return NextResponse.json({ error: "property_id and investor_id are required" }, { status: 400 });
    }

    const id = uuidv4();

    db.prepare(`
      INSERT INTO property_investors (id, property_id, investor_id, ownership_percentage, investment_amount, investment_date, role, distribution_preference, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      body.property_id,
      body.investor_id,
      body.ownership_percentage || 0,
      body.investment_amount != null ? body.investment_amount : null,
      body.investment_date || null,
      body.role || "member",
      body.distribution_preference || "pro_rata",
      body.notes || null
    );

    const record = db.prepare("SELECT * FROM property_investors WHERE id = ?").get(id);
    return NextResponse.json(record, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
