import type Database from "better-sqlite3";
import { evaluatePortfolio, localToday, type PortfolioResult } from "./checks";
import type { Property, Lease, Expense, InsuranceCertificate, Loan, Valuation } from "./types";

/**
 * Loads every row the checks engine needs (optionally for one property) and
 * evaluates it as of today.
 */
export function loadPortfolio(db: Database.Database, propertyId?: string | null): PortfolioResult {
  const where = propertyId ? " WHERE property_id = ?" : "";
  const args = propertyId ? [propertyId] : [];

  const properties = (propertyId
    ? db.prepare("SELECT * FROM properties WHERE id = ?").all(propertyId)
    : db.prepare("SELECT * FROM properties ORDER BY name COLLATE NOCASE").all()) as Property[];

  return evaluatePortfolio({
    today: localToday(),
    properties,
    leases: db.prepare(`SELECT * FROM leases${where}`).all(...args) as Lease[],
    expenses: db.prepare(`SELECT * FROM expenses${where}`).all(...args) as Expense[],
    insurance: db.prepare(`SELECT * FROM insurance_certificates${where}`).all(...args) as InsuranceCertificate[],
    loans: db.prepare(`SELECT * FROM loans${where}`).all(...args) as Loan[],
    valuations: db.prepare(`SELECT * FROM valuations${where}`).all(...args) as Valuation[],
  });
}

// ---------------------------------------------------------------------------
// Request parsing helpers shared by the API routes
// ---------------------------------------------------------------------------
export function num(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

export function date(v: unknown): string | null {
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
}

export function text(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" ? null : t;
}

const USAGES = ["investment", "primary_residence", "second_home", "land_hold"];

export function usage(v: unknown): string {
  return typeof v === "string" && USAGES.includes(v) ? v : "investment";
}

export function ownership(v: unknown): number {
  const n = num(v);
  if (n === null) return 100;
  return Math.min(100, Math.max(0, n));
}

const LOAN_TYPES = ["mortgage", "commercial", "heloc", "construction", "seller_financing", "other"];
const RATE_TYPES = ["fixed", "adjustable", "interest_only"];

export function parseLoan(body: Record<string, unknown>) {
  const lender = text(body.lender);
  const balance = num(body.current_balance);
  const asOf = date(body.balance_as_of);
  if (!lender || balance === null || balance < 0 || !asOf) {
    return { error: "Lender, current balance and balance as-of date are required" } as const;
  }
  return {
    values: {
      lender,
      loan_type: LOAN_TYPES.includes(String(body.loan_type)) ? String(body.loan_type) : "mortgage",
      original_amount: num(body.original_amount),
      current_balance: balance,
      balance_as_of: asOf,
      interest_rate: num(body.interest_rate),
      rate_type: RATE_TYPES.includes(String(body.rate_type)) ? String(body.rate_type) : "fixed",
      rate_adjust_date: date(body.rate_adjust_date),
      monthly_payment: num(body.monthly_payment),
      origination_date: date(body.origination_date),
      maturity_date: date(body.maturity_date),
      notes: text(body.notes),
    },
  } as const;
}
