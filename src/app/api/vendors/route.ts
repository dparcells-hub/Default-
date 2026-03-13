import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { v4 as uuidv4 } from "uuid";

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    const search = request.nextUrl.searchParams.get("search");
    const status = request.nextUrl.searchParams.get("status");

    let query = "SELECT * FROM vendors";
    const conditions: string[] = [];
    const params: string[] = [];

    if (search) {
      conditions.push("(name LIKE ? OR contact_name LIKE ? OR email LIKE ?)");
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (status) {
      conditions.push("status = ?");
      params.push(status);
    }

    if (conditions.length > 0) {
      query += " WHERE " + conditions.join(" AND ");
    }
    query += " ORDER BY name ASC";

    const vendors = db.prepare(query).all(...params);
    return NextResponse.json(vendors);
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
      INSERT INTO vendors (id, name, contact_name, email, phone, address, city, state, zip, category, notes, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, body.name, body.contact_name || null, body.email || null, body.phone || null, body.address || null, body.city || null, body.state || null, body.zip || null, body.category || 'general', body.notes || null, body.status || 'active');

    const vendor = db.prepare("SELECT * FROM vendors WHERE id = ?").get(id);
    return NextResponse.json(vendor, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
