import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

// Figures depend on today's date and live data: never cache at build time.
export const dynamic = "force-dynamic";

export async function GET() {
  const db = getDb();

  // Upcoming lease expirations (next 90 days)
  const upcoming_lease_expirations = db.prepare(`
    SELECT l.*, p.name as property_name
    FROM leases l
    JOIN properties p ON l.property_id = p.id
    WHERE l.status = 'active'
      AND l.lease_end >= date('now')
      AND l.lease_end <= date('now', '+90 days')
    ORDER BY l.lease_end ASC
    LIMIT 20
  `).all();

  // Upcoming / unpaid bills
  const upcoming_bills = db.prepare(`
    SELECT e.*, p.name as property_name
    FROM expenses e
    JOIN properties p ON e.property_id = p.id
    WHERE e.paid = 0
      AND (e.due_date IS NOT NULL OR e.date >= date('now', '-30 days'))
    ORDER BY COALESCE(e.due_date, e.date) ASC
    LIMIT 20
  `).all();

  // Insurance alerts (expired or expiring within 30 days)
  const insurance_alerts = db.prepare(`
    SELECT ic.*, p.name as property_name
    FROM insurance_certificates ic
    JOIN properties p ON ic.property_id = p.id
    WHERE ic.status = 'active'
      AND ic.expiration_date <= date('now', '+30 days')
    ORDER BY ic.expiration_date ASC
    LIMIT 20
  `).all();

  // Properties without any insurance
  const properties_missing_insurance = db.prepare(`
    SELECT p.id, p.name, p.address
    FROM properties p
    WHERE NOT EXISTS (
      SELECT 1 FROM insurance_certificates ic
      WHERE ic.property_id = p.id
        AND ic.status = 'active'
        AND ic.expiration_date > date('now')
    )
  `).all();

  // Summary stats
  const total_properties = (db.prepare("SELECT COUNT(*) as count FROM properties").get() as { count: number }).count;
  const total_units = (db.prepare("SELECT COALESCE(SUM(units), 0) as total FROM properties").get() as { total: number }).total;
  const total_monthly_income = (db.prepare("SELECT COALESCE(SUM(monthly_rent), 0) as total FROM leases WHERE status = 'active'").get() as { total: number }).total;

  // Monthly expenses (current month)
  const now = new Date();
  const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const monthEnd = `${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, "0")}-01`;
  const total_monthly_expenses = (db.prepare("SELECT COALESCE(SUM(amount), 0) as total FROM expenses WHERE date >= ? AND date < ?").get(monthStart, monthEnd) as { total: number }).total;

  const active_leases = (db.prepare("SELECT COUNT(*) as count FROM leases WHERE status = 'active'").get() as { count: number }).count;
  const occupancy_rate = total_units > 0 ? (Math.min(active_leases, total_units) / total_units) * 100 : 0;

  return NextResponse.json({
    upcoming_lease_expirations,
    upcoming_bills,
    insurance_alerts,
    properties_missing_insurance,
    total_properties,
    total_units,
    total_monthly_income,
    total_monthly_expenses,
    occupancy_rate,
  });
}
