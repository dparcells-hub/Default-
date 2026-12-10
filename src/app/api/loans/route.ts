import { NextRequest, NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { getDb } from "@/lib/db";
import { parseLoan } from "@/lib/portfolio-data";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const db = getDb();
  const propertyId = req.nextUrl.searchParams.get("property_id");
  const rows = propertyId
    ? db.prepare("SELECT * FROM loans WHERE property_id = ? ORDER BY maturity_date").all(propertyId)
    : db.prepare("SELECT l.*, p.name AS property_name FROM loans l JOIN properties p ON p.id = l.property_id ORDER BY l.maturity_date").all();
  return NextResponse.json(rows);
}

export async function POST(req: NextRequest) {
  const db = getDb();
  const body = await req.json();
  const property = db.prepare("SELECT id FROM properties WHERE id = ?").get(body.property_id);
  if (!property) return NextResponse.json({ error: "Property not found" }, { status: 400 });

  const parsed = parseLoan(body);
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });

  const id = uuidv4();
  const v = parsed.values;
  db.prepare(`
    INSERT INTO loans (id, property_id, lender, loan_type, original_amount, current_balance, balance_as_of,
      interest_rate, rate_type, rate_adjust_date, monthly_payment, origination_date, maturity_date, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, body.property_id, v.lender, v.loan_type, v.original_amount, v.current_balance, v.balance_as_of,
    v.interest_rate, v.rate_type, v.rate_adjust_date, v.monthly_payment, v.origination_date, v.maturity_date, v.notes);

  return NextResponse.json(db.prepare("SELECT * FROM loans WHERE id = ?").get(id), { status: 201 });
}
