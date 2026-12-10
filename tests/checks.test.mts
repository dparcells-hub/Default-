import { test } from "node:test";
import assert from "node:assert/strict";
import {
  evaluatePortfolio,
  estimateLoanBalance,
  daysBetween,
  wholeMonthsBetween,
  type PortfolioInput,
} from "../src/lib/checks.ts";

const TODAY = "2026-12-10";

function property(overrides: Record<string, unknown> = {}) {
  return {
    id: "p1",
    name: "Test Property",
    address: "1 Main St",
    city: "Town",
    state: "NJ",
    zip: "07000",
    property_type: "residential",
    units: 2,
    purchase_price: 500_000,
    purchase_date: "2020-01-15",
    square_footage: null,
    year_built: null,
    notes: null,
    usage: "investment",
    ownership_percentage: 100,
    entity_name: null,
    annual_property_tax: 12_000,
    next_tax_due_date: "2027-02-01",
    hoa_monthly: null,
    created_at: "2024-01-01 00:00:00",
    updated_at: "2024-01-01 00:00:00",
    ...overrides,
  };
}

function lease(overrides: Record<string, unknown> = {}) {
  return {
    id: "l1",
    property_id: "p1",
    tenant_name: "Tenant A",
    unit_number: "1",
    monthly_rent: 2_500,
    security_deposit: null,
    lease_start: "2026-01-01",
    lease_end: "2027-12-31",
    rent_due_day: 1,
    status: "active",
    escalation_rate: 0,
    notes: null,
    original_filename: null,
    created_at: "",
    updated_at: "",
    ...overrides,
  };
}

function policy(overrides: Record<string, unknown> = {}) {
  return {
    id: "i1",
    property_id: "p1",
    provider: "Acme Mutual",
    policy_number: "POL-1",
    coverage_type: "landlord",
    coverage_amount: 600_000,
    premium: 2_400,
    effective_date: "2026-06-01",
    expiration_date: "2027-06-01",
    status: "active",
    insured_name: null,
    original_filename: null,
    notes: null,
    created_at: "",
    updated_at: "",
    ...overrides,
  };
}

function loan(overrides: Record<string, unknown> = {}) {
  return {
    id: "m1",
    property_id: "p1",
    lender: "First Bank",
    loan_type: "mortgage",
    original_amount: 400_000,
    current_balance: 350_000,
    balance_as_of: TODAY,
    interest_rate: 4,
    rate_type: "fixed",
    rate_adjust_date: null,
    monthly_payment: 1_900,
    origination_date: "2020-01-15",
    maturity_date: "2050-02-01",
    notes: null,
    created_at: "",
    updated_at: "",
    ...overrides,
  };
}

function input(overrides: Partial<Record<keyof PortfolioInput, unknown>> = {}): PortfolioInput {
  return {
    today: TODAY,
    properties: [property()],
    leases: [lease(), lease({ id: "l2", unit_number: "2", tenant_name: "Tenant B" })],
    expenses: [],
    insurance: [policy()],
    loans: [loan()],
    valuations: [{ id: "v1", property_id: "p1", value: 700_000, as_of: "2026-10-01", source: "appraisal", notes: null, created_at: "" }],
    ...overrides,
  } as PortfolioInput;
}

const rules = (result: ReturnType<typeof evaluatePortfolio>) => result.findings.map((f) => f.rule).sort();

test("date helpers count calendar days and whole months", () => {
  assert.equal(daysBetween("2026-12-10", "2026-12-31"), 21);
  assert.equal(daysBetween("2026-12-10", "2026-12-01"), -9);
  assert.equal(wholeMonthsBetween("2026-01-31", "2026-03-01"), 1);
  assert.equal(wholeMonthsBetween("2026-05-01", "2026-04-01"), 0);
});

test("a healthy, fully set up property produces no findings", () => {
  const result = evaluatePortfolio(input());
  assert.deepEqual(result.findings, []);
  assert.deepEqual(result.summary, { critical: 0, warning: 0, info: 0 });
});

test("portfolio metrics: value, debt, equity, LTV and cash flow", () => {
  const result = evaluatePortfolio(input());
  const m = result.metrics[0];
  assert.equal(m.value, 700_000);
  assert.equal(m.debt, 350_000);
  assert.equal(m.equity, 350_000);
  assert.equal(m.ltv, 50);
  assert.equal(m.monthly_income, 5_000);
  // Opex = tax 1,000 + insurance 200; debt service 1,900.
  assert.equal(m.monthly_operating_expenses, 1_200);
  assert.equal(m.monthly_cash_flow, 5_000 - 1_200 - 1_900);
  assert.equal(m.annual_noi, (5_000 - 1_200) * 12);
  assert.equal(result.totals.occupancy_rate, 100);
  assert.equal(m.appreciation, 200_000);
});

test("ownership percentage scales my equity", () => {
  const result = evaluatePortfolio(input({ properties: [property({ ownership_percentage: 25 })] }));
  assert.equal(result.metrics[0].my_equity, 87_500);
  assert.equal(result.totals.my_equity, 87_500);
});

test("missing insurance is critical; an expiring policy is a warning", () => {
  const none = evaluatePortfolio(input({ insurance: [] }));
  assert.ok(none.findings.some((f) => f.rule === "insurance_none" && f.severity === "critical"));

  const expiring = evaluatePortfolio(input({ insurance: [policy({ expiration_date: "2026-12-30" })] }));
  const f = expiring.findings.find((x) => x.rule === "insurance_expiring");
  assert.equal(f?.severity, "warning");
  assert.equal(f?.days, 20);

  const renewed = evaluatePortfolio(input({
    insurance: [policy({ expiration_date: "2026-12-30" }), policy({ id: "i2", effective_date: "2026-12-30", expiration_date: "2027-12-30" })],
  }));
  assert.ok(!renewed.findings.some((x) => x.rule === "insurance_expiring"), "a recorded renewal clears the reminder");
});

test("expired-but-active lease is critical and stops counting toward a vacancy", () => {
  const result = evaluatePortfolio(input({ leases: [lease({ lease_end: "2026-11-30" }), lease({ id: "l2" })] }));
  const holdover = result.findings.find((f) => f.rule === "lease_holdover");
  assert.equal(holdover?.severity, "critical");
  assert.ok(!result.findings.some((f) => f.rule === "vacancy"));
});

test("lease expiration windows: 30 days warns, 90 days notifies", () => {
  const soon = evaluatePortfolio(input({ leases: [lease({ lease_end: "2027-01-05" }), lease({ id: "l2" })] }));
  assert.equal(soon.findings.find((f) => f.rule === "lease_expiring")?.severity, "warning");
  const later = evaluatePortfolio(input({ leases: [lease({ lease_end: "2027-02-20" }), lease({ id: "l2" })] }));
  assert.equal(later.findings.find((f) => f.rule === "lease_expiring")?.severity, "info");
});

test("rent escalation anniversary is flagged within 30 days", () => {
  const result = evaluatePortfolio(input({
    leases: [lease({ lease_start: "2023-12-20", lease_end: "2028-12-19", escalation_rate: 3 }), lease({ id: "l2" })],
  }));
  const f = result.findings.find((x) => x.rule === "lease_escalation");
  assert.equal(f?.due_date, "2026-12-20");
  assert.match(f!.detail, /\$2,575/);
});

test("vacancy only applies to investment properties", () => {
  const vacant = evaluatePortfolio(input({ leases: [lease()] }));
  assert.ok(vacant.findings.some((f) => f.rule === "vacancy"));
  const home = evaluatePortfolio(input({ properties: [property({ usage: "primary_residence" })], leases: [] }));
  assert.ok(!home.findings.some((f) => f.rule === "vacancy" || f.rule === "cash_flow_negative"));
});

test("loan maturity, rate reset, leverage and underwater checks", () => {
  const maturing = evaluatePortfolio(input({ loans: [loan({ maturity_date: "2027-03-01" })] }));
  assert.equal(maturing.findings.find((f) => f.rule === "loan_maturing")?.severity, "critical");

  const later = evaluatePortfolio(input({ loans: [loan({ maturity_date: "2027-10-01" })] }));
  assert.equal(later.findings.find((f) => f.rule === "loan_maturing")?.severity, "warning");

  const arm = evaluatePortfolio(input({ loans: [loan({ rate_type: "adjustable", rate_adjust_date: "2027-02-01" })] }));
  assert.ok(arm.findings.some((f) => f.rule === "rate_reset" && f.severity === "warning"));

  const high = evaluatePortfolio(input({ loans: [loan({ current_balance: 600_000 })] }));
  assert.ok(high.findings.some((f) => f.rule === "ltv_high"));

  const under = evaluatePortfolio(input({ loans: [loan({ current_balance: 750_000 })] }));
  assert.ok(under.findings.some((f) => f.rule === "ltv_underwater" && f.severity === "critical"));
});

test("loan balance amortizes forward from its as-of date", () => {
  const twelveMonthsAgo = "2025-12-10";
  const est = estimateLoanBalance({ current_balance: 100_000, balance_as_of: twelveMonthsAgo, interest_rate: 6, monthly_payment: 1_000 }, TODAY);
  // Closed form: B(1+r)^n - P((1+r)^n - 1)/r
  const r = 0.005;
  const expected = 100_000 * (1 + r) ** 12 - 1_000 * (((1 + r) ** 12 - 1) / r);
  assert.ok(Math.abs(est - expected) < 0.01);
  // No payment means no change; interest shortfall never grows the balance.
  assert.equal(estimateLoanBalance({ current_balance: 100_000, balance_as_of: twelveMonthsAgo, interest_rate: 6, monthly_payment: null }, TODAY), 100_000);
  assert.equal(estimateLoanBalance({ current_balance: 100_000, balance_as_of: twelveMonthsAgo, interest_rate: 6, monthly_payment: 100 }, TODAY), 100_000);
});

test("bills, property tax and valuation freshness", () => {
  const result = evaluatePortfolio(input({
    properties: [property({ next_tax_due_date: "2026-12-20" })],
    expenses: [
      { id: "e1", property_id: "p1", category: "maintenance", description: "Roof repair", amount: 1_200, date: "2026-11-01", recurring: 0, recurring_frequency: null, vendor: "Roofer", due_date: "2026-11-15", paid: 0, original_filename: null, created_at: "", updated_at: "" },
      { id: "e2", property_id: "p1", category: "utilities", description: "Water", amount: 90, date: "2026-12-01", recurring: 0, recurring_frequency: null, vendor: null, due_date: "2026-12-14", paid: 0, original_filename: null, created_at: "", updated_at: "" },
    ],
    valuations: [{ id: "v1", property_id: "p1", value: 700_000, as_of: "2025-01-01", source: "estimate", notes: null, created_at: "" }],
  }));
  assert.equal(result.findings.find((f) => f.rule === "bill_overdue")?.severity, "critical");
  assert.equal(result.findings.find((f) => f.rule === "bill_due")?.severity, "warning");
  assert.equal(result.findings.find((f) => f.rule === "tax_due")?.severity, "warning");
  assert.ok(result.findings.some((f) => f.rule === "value_stale"));
});

test("recurring expenses count once per bill and do not double count mortgage", () => {
  const monthlyWater = (id: string, date: string) => ({ id, property_id: "p1", category: "utilities", description: "Water", amount: 100, date, recurring: 1, recurring_frequency: "monthly", vendor: null, due_date: null, paid: 1, original_filename: null, created_at: "", updated_at: "" });
  const result = evaluatePortfolio(input({
    expenses: [
      monthlyWater("e1", "2026-10-01"),
      monthlyWater("e2", "2026-11-01"),
      { ...monthlyWater("e3", "2026-11-01"), category: "mortgage", description: "Mortgage", amount: 1_900 },
      { ...monthlyWater("e4", "2026-01-15"), category: "maintenance", description: "Gutter cleaning", amount: 600, recurring_frequency: "annually" },
    ],
  }));
  const m = result.metrics[0];
  assert.equal(m.monthly_operating_expenses, 1_200 + 100 + 50);
  assert.equal(m.monthly_debt_service, 1_900);
});

test("portfolio cash flow counts rentals only; homes report a carrying cost", () => {
  const result = evaluatePortfolio(input({
    properties: [property(), property({ id: "p2", name: "Home", usage: "primary_residence", units: 1, annual_property_tax: 24_000 })],
    loans: [loan(), loan({ id: "m2", property_id: "p2", monthly_payment: 3_000 })],
    insurance: [policy(), policy({ id: "i2", property_id: "p2", premium: 1_200 })],
  }));
  assert.equal(result.totals.monthly_cash_flow, 5_000 - 1_200 - 1_900);
  assert.equal(result.totals.rental_debt_service, 1_900);
  assert.equal(result.totals.monthly_debt_service, 4_900);
  assert.equal(result.totals.personal_carrying_cost, 2_000 + 100 + 3_000);
});

test("findings are sorted by severity, then soonest date", () => {
  const result = evaluatePortfolio(input({
    insurance: [],
    leases: [lease({ lease_end: "2027-01-05" }), lease({ id: "l2", lease_end: "2027-02-20" })],
  }));
  const order = result.findings.map((f) => f.severity);
  const rank = { critical: 0, warning: 1, info: 2 } as const;
  for (let i = 1; i < order.length; i++) assert.ok(rank[order[i - 1]] <= rank[order[i]]);
  assert.deepEqual(rules(result).includes("insurance_none"), true);
});
