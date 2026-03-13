import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { v4 as uuidv4 } from "uuid";

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    const searchParams = request.nextUrl.searchParams;
    const status = searchParams.get("status");
    const search = searchParams.get("search");
    const propertyId = searchParams.get("property_id");

    if (propertyId) {
      const investors = db.prepare(`
        SELECT i.*, pi.ownership_percentage, pi.investment_amount, pi.role,
          pi.investment_date, pi.distribution_preference, pi.id as relationship_id
        FROM investors i
        JOIN property_investors pi ON i.id = pi.investor_id
        WHERE pi.property_id = ?
        ORDER BY i.name ASC
      `).all(propertyId);
      return NextResponse.json(investors);
    }

    const conditions: string[] = [];
    const params: string[] = [];

    if (status === "active") {
      conditions.push("i.status = 'active'");
    }

    if (search) {
      conditions.push("(i.name LIKE ? OR i.email LIKE ? OR i.company LIKE ?)");
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    let query = "SELECT i.* FROM investors i";
    if (conditions.length > 0) {
      query += " WHERE " + conditions.join(" AND ");
    }
    query += " ORDER BY i.name ASC";

    const investors = db.prepare(query).all(...params);
    return NextResponse.json(investors);
  } catch (error) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const db = getDb();
    const body = await request.json();
    const id = uuidv4();

    db.prepare(`
      INSERT INTO investors (id, name, email, phone, company, address, city, state, zip, investor_type, tax_id, notes, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      body.name,
      body.email || null,
      body.phone || null,
      body.company || null,
      body.address || null,
      body.city || null,
      body.state || null,
      body.zip || null,
      body.investor_type || "individual",
      body.tax_id || null,
      body.notes || null,
      body.status || "active"
    );

    const investor = db.prepare("SELECT * FROM investors WHERE id = ?").get(id);
    return NextResponse.json(investor, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
