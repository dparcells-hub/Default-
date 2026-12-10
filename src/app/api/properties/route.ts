import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { v4 as uuidv4 } from "uuid";
import { loadPortfolio, num, date, text, usage, ownership } from "@/lib/portfolio-data";
import { localToday } from "@/lib/checks";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = getDb();
  const properties = db.prepare(`
    SELECT p.*,
      (SELECT COUNT(*) FROM leases WHERE property_id = p.id AND status = 'active') as active_leases,
      (SELECT COALESCE(SUM(monthly_rent), 0) FROM leases WHERE property_id = p.id AND status = 'active') as monthly_income
    FROM properties p
    ORDER BY p.created_at DESC
  `).all() as Array<{ id: string }>;

  // Attach value, debt, equity and check counts from the checks engine.
  const { metrics } = loadPortfolio(db);
  const byId = new Map(metrics.map((m) => [m.property_id, m]));
  return NextResponse.json(properties.map((p) => ({ ...p, metrics: byId.get(p.id) ?? null })));
}

export async function POST(req: NextRequest) {
  try {
    const db = getDb();
    const body = await req.json();

    if (!body.name || !body.address || !body.city || !body.state || !body.zip) {
      return NextResponse.json({ error: "Missing required fields: name, address, city, state, zip" }, { status: 400 });
    }

    const id = uuidv4();

    const insert = db.transaction(() => {
      db.prepare(`
        INSERT INTO properties (id, name, address, city, state, zip, property_type, units, purchase_price, purchase_date,
          square_footage, year_built, notes, usage, ownership_percentage, entity_name, annual_property_tax,
          next_tax_due_date, hoa_monthly)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        body.name,
        body.address,
        body.city,
        body.state,
        body.zip,
        body.property_type || "residential",
        body.units || 1,
        num(body.purchase_price),
        date(body.purchase_date),
        num(body.square_footage),
        num(body.year_built),
        text(body.notes),
        usage(body.usage),
        ownership(body.ownership_percentage),
        text(body.entity_name),
        num(body.annual_property_tax),
        date(body.next_tax_due_date),
        num(body.hoa_monthly),
      );

      // Optional starting value, recorded as the first valuation.
      const currentValue = num(body.current_value);
      if (currentValue && currentValue > 0) {
        db.prepare("INSERT INTO valuations (id, property_id, value, as_of, source) VALUES (?, ?, ?, ?, ?)")
          .run(uuidv4(), id, currentValue, date(body.current_value_as_of) || localToday(), "estimate");
      }
    });
    insert();

    const property = db.prepare("SELECT * FROM properties WHERE id = ?").get(id);
    return NextResponse.json(property, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create property" }, { status: 500 });
  }
}
