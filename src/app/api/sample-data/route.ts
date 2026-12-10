import { NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { getDb } from "@/lib/db";
import { localToday } from "@/lib/checks";

export const dynamic = "force-dynamic";

/**
 * Loads (POST) or removes (DELETE) a small sample portfolio so the tracker can
 * be explored before real data is entered. Every sample row hangs off a
 * property whose id starts with "sample-", so removal is a single cascade.
 * Dates are relative to today so the checks always have something to show.
 */

function shift(base: string, { days = 0, months = 0, years = 0 }: { days?: number; months?: number; years?: number }): string {
  const [y, m, d] = base.split("-").map(Number);
  const dt = new Date(Date.UTC(y + years, m - 1 + months, d + days));
  return dt.toISOString().slice(0, 10);
}

export async function POST() {
  const db = getDb();
  const existing = db.prepare("SELECT COUNT(*) AS n FROM properties WHERE id LIKE 'sample-%'").get() as { n: number };
  if (existing.n > 0) {
    return NextResponse.json({ error: "Sample portfolio is already loaded" }, { status: 409 });
  }

  const T = localToday();
  const at = (o: Parameters<typeof shift>[1]) => shift(T, o);

  const property = db.prepare(`
    INSERT INTO properties (id, name, address, city, state, zip, property_type, units, purchase_price, purchase_date,
      square_footage, year_built, notes, usage, ownership_percentage, entity_name, annual_property_tax, next_tax_due_date, hoa_monthly)
    VALUES (@id, @name, @address, @city, @state, @zip, @property_type, @units, @purchase_price, @purchase_date,
      @square_footage, @year_built, @notes, @usage, @ownership_percentage, @entity_name, @annual_property_tax, @next_tax_due_date, @hoa_monthly)
  `);
  const valuation = db.prepare("INSERT INTO valuations (id, property_id, value, as_of, source) VALUES (?, ?, ?, ?, ?)");
  const loan = db.prepare(`
    INSERT INTO loans (id, property_id, lender, loan_type, original_amount, current_balance, balance_as_of, interest_rate,
      rate_type, rate_adjust_date, monthly_payment, origination_date, maturity_date)
    VALUES (@id, @property_id, @lender, @loan_type, @original_amount, @current_balance, @balance_as_of, @interest_rate,
      @rate_type, @rate_adjust_date, @monthly_payment, @origination_date, @maturity_date)
  `);
  const lease = db.prepare(`
    INSERT INTO leases (id, property_id, tenant_name, unit_number, monthly_rent, security_deposit, lease_start, lease_end, status, escalation_rate)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)
  `);
  const policy = db.prepare(`
    INSERT INTO insurance_certificates (id, property_id, provider, policy_number, coverage_type, coverage_amount, premium, effective_date, expiration_date, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')
  `);
  const expense = db.prepare(`
    INSERT INTO expenses (id, property_id, category, description, amount, date, recurring, recurring_frequency, vendor, due_date, paid)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const base = { square_footage: null, year_built: null, notes: "Sample data. Remove from the dashboard when you are ready.", entity_name: null, hoa_monthly: null, ownership_percentage: 100 };

  db.transaction(() => {
    // 1. Duplex: healthy rental with a lease coming up and taxes due soon.
    property.run({ ...base, id: "sample-duplex", name: "Sample: Maple Avenue Duplex", address: "41 Maple Ave", city: "Montclair", state: "NJ", zip: "07042",
      property_type: "residential", units: 2, purchase_price: 640000, purchase_date: at({ years: -7 }), year_built: 1925, square_footage: 2900,
      usage: "investment", annual_property_tax: 18400, next_tax_due_date: at({ days: 12 }) });
    valuation.run(uuidv4(), "sample-duplex", 780000, at({ years: -3 }), "online_estimate");
    valuation.run(uuidv4(), "sample-duplex", 865000, at({ days: -60 }), "online_estimate");
    loan.run({ id: uuidv4(), property_id: "sample-duplex", lender: "Hometown Savings Bank", loan_type: "mortgage", original_amount: 512000,
      current_balance: 448300, balance_as_of: at({ days: -40 }), interest_rate: 3.25, rate_type: "fixed", rate_adjust_date: null,
      monthly_payment: 2228, origination_date: at({ years: -7 }), maturity_date: at({ years: 23 }) });
    lease.run(uuidv4(), "sample-duplex", "R. Alvarez", "A", 3150, 4725, at({ months: -11 }), at({ days: 35 }), 0);
    lease.run(uuidv4(), "sample-duplex", "K. Chen", "B", 3050, 4575, at({ years: -2 }), at({ years: 1 }), 0);
    policy.run(uuidv4(), "sample-duplex", "Garden State Mutual", "GSM-448812", "landlord", 700000, 2950, at({ days: -165 }), at({ days: 200 }));

    // 2. Retail strip (50% joint venture): vacancy, renewals, maturing loan, overdue bill.
    property.run({ ...base, id: "sample-retail", name: "Sample: Route 10 Retail Strip", address: "1200 Route 10", city: "Whippany", state: "NJ", zip: "07981",
      property_type: "commercial", units: 5, purchase_price: 2150000, purchase_date: at({ years: -9 }), year_built: 1988, square_footage: 14200,
      usage: "investment", ownership_percentage: 50, entity_name: "Route 10 Retail Partners LLC", annual_property_tax: 46000, next_tax_due_date: at({ days: 40 }) });
    valuation.run(uuidv4(), "sample-retail", 2950000, at({ months: -20 }), "broker_opinion");
    loan.run({ id: uuidv4(), property_id: "sample-retail", lender: "Metro Commercial Capital", loan_type: "commercial", original_amount: 1720000,
      current_balance: 1610000, balance_as_of: at({ days: -25 }), interest_rate: 4.85, rate_type: "fixed", rate_adjust_date: null,
      monthly_payment: 9450, origination_date: at({ years: -9, months: 4 }), maturity_date: at({ months: 8 }) });
    lease.run(uuidv4(), "sample-retail", "Bagel Corner", "1", 6800, 13600, at({ years: -2, days: 20 }), at({ years: 3 }), 3);
    lease.run(uuidv4(), "sample-retail", "Summit Nail Spa", "2", 5200, 10400, at({ years: -1, months: -3 }), at({ years: 2 }), 2.5);
    lease.run(uuidv4(), "sample-retail", "Whippany Wellness", "3", 7400, 14800, at({ years: -5, days: 21 }), at({ days: 21 }), 0);
    lease.run(uuidv4(), "sample-retail", "Express Mail Center", "4", 4900, 9800, at({ months: -30 }), at({ months: 30 }), 0);
    policy.run(uuidv4(), "sample-retail", "Keystone Commercial Insurance", "KCI-77310", "property", 2600000, 14800, at({ days: -347 }), at({ days: 18 }));
    policy.run(uuidv4(), "sample-retail", "Keystone Commercial Insurance", "KCI-77311", "general_liability", 2000000, 4200, at({ days: -347 }), at({ days: 18 }));
    expense.run(uuidv4(), "sample-retail", "maintenance", "Common area maintenance", 2400, at({ days: -10 }), 1, "monthly", "Clearview Property Services", null, 1);
    expense.run(uuidv4(), "sample-retail", "maintenance", "Snow removal contract", 9600, at({ months: -1 }), 1, "annually", "North Jersey Snow Pros", null, 1);
    expense.run(uuidv4(), "sample-retail", "maintenance", "Parking lot sealcoat", 6850, at({ days: -40 }), 0, null, "Blacktop Solutions", at({ days: -9 }), 0);

    // 3. Shore house (second home): no insurance on file, ARM resetting, tax date passed.
    property.run({ ...base, id: "sample-shore", name: "Sample: Bay Avenue Shore House", address: "210 Bay Ave", city: "Point Pleasant Beach", state: "NJ", zip: "08742",
      property_type: "residential", units: 1, purchase_price: 925000, purchase_date: at({ years: -4 }), year_built: 2004, square_footage: 1850,
      usage: "second_home", annual_property_tax: 14900, next_tax_due_date: at({ days: -6 }) });
    valuation.run(uuidv4(), "sample-shore", 1080000, at({ months: -3 }), "online_estimate");
    loan.run({ id: uuidv4(), property_id: "sample-shore", lender: "Coastal Federal", loan_type: "mortgage", original_amount: 740000,
      current_balance: 688000, balance_as_of: at({ days: -20 }), interest_rate: 5.125, rate_type: "adjustable", rate_adjust_date: at({ days: 58 }),
      monthly_payment: 4210, origination_date: at({ years: -4 }), maturity_date: at({ years: 26 }) });

    // 4. Flex industrial: high leverage and slightly negative cash flow.
    property.run({ ...base, id: "sample-flex", name: "Sample: Parsippany Flex Industrial", address: "75 Industrial Rd", city: "Parsippany", state: "NJ", zip: "07054",
      property_type: "industrial", units: 2, purchase_price: 3400000, purchase_date: at({ years: -2 }), year_built: 1979, square_footage: 38000,
      usage: "investment", entity_name: "75 Industrial Holdings LLC", annual_property_tax: 58000, next_tax_due_date: at({ days: 40 }) });
    valuation.run(uuidv4(), "sample-flex", 3350000, at({ days: -45 }), "broker_opinion");
    loan.run({ id: uuidv4(), property_id: "sample-flex", lender: "Liberty Bridge Lending", loan_type: "commercial", original_amount: 2950000,
      current_balance: 2880000, balance_as_of: at({ days: -15 }), interest_rate: 6.9, rate_type: "fixed", rate_adjust_date: null,
      monthly_payment: 20400, origination_date: at({ years: -2 }), maturity_date: at({ years: 4 }) });
    lease.run(uuidv4(), "sample-flex", "Precision Parts Co.", "100", 14500, 29000, at({ months: -20 }), at({ years: 3 }), 2.5);
    lease.run(uuidv4(), "sample-flex", "Tri-County HVAC Supply", "200", 11800, 23600, at({ months: -14 }), at({ years: 4 }), 2.5);
    policy.run(uuidv4(), "sample-flex", "Keystone Commercial Insurance", "KCI-80245", "property", 3600000, 21000, at({ days: -215 }), at({ days: 150 }));

    // 5. Primary residence: fully set up, little to flag.
    property.run({ ...base, id: "sample-home", name: "Sample: Glen Ridge Home", address: "18 Ridgewood Ave", city: "Glen Ridge", state: "NJ", zip: "07028",
      property_type: "residential", units: 1, purchase_price: 780000, purchase_date: at({ years: -10 }), year_built: 1912, square_footage: 3100,
      usage: "primary_residence", annual_property_tax: 24800, next_tax_due_date: at({ days: 52 }) });
    valuation.run(uuidv4(), "sample-home", 1150000, at({ months: -2 }), "online_estimate");
    loan.run({ id: uuidv4(), property_id: "sample-home", lender: "Hometown Savings Bank", loan_type: "mortgage", original_amount: 624000,
      current_balance: 520000, balance_as_of: at({ days: -30 }), interest_rate: 3.0, rate_type: "fixed", rate_adjust_date: null,
      monthly_payment: 2950, origination_date: at({ years: -5 }), maturity_date: at({ years: 25 }) });
    policy.run(uuidv4(), "sample-home", "Garden State Mutual", "GSM-120554", "property", 1000000, 3400, at({ days: -100 }), at({ days: 265 }));
  })();

  return NextResponse.json({ success: true }, { status: 201 });
}

export async function DELETE() {
  const db = getDb();
  const result = db.prepare("DELETE FROM properties WHERE id LIKE 'sample-%'").run();
  return NextResponse.json({ success: true, removed: result.changes });
}
