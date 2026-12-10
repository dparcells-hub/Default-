/**
 * Portfolio checks engine.
 *
 * Pure functions only: no database, no framework imports. The API route
 * loads rows from SQLite and hands them to `evaluatePortfolio`, which returns
 * per-property metrics, portfolio totals and a prioritized list of findings
 * ("checks") that need attention.
 *
 * All dates are ISO "YYYY-MM-DD" strings and are compared as calendar days in
 * UTC, so results do not drift with the server's time zone.
 */
import type {
  Property,
  Lease,
  Expense,
  InsuranceCertificate,
  Loan,
  Valuation,
} from "./types";

// ---------------------------------------------------------------------------
// Thresholds (days unless noted). Adjust here to tune every check at once.
// ---------------------------------------------------------------------------
export const THRESHOLDS = {
  insuranceWarnDays: 30,
  insuranceNoticeDays: 60,
  leaseWarnDays: 30,
  leaseNoticeDays: 90,
  escalationNoticeDays: 30,
  billWarnDays: 7,
  loanMaturityCriticalDays: 180,
  loanMaturityWarnDays: 365,
  rateResetWarnDays: 90,
  loanBalanceStaleDays: 365,
  taxWarnDays: 14,
  taxNoticeDays: 45,
  valuationStaleDays: 365,
  ltvWarnPct: 80,
  coverageToValueMinPct: 80,
} as const;

export type Severity = "critical" | "warning" | "info";

export type FindingCategory =
  | "insurance"
  | "leases"
  | "occupancy"
  | "bills"
  | "financing"
  | "tax"
  | "valuation"
  | "cash_flow"
  | "data";

export interface Finding {
  /** Stable key: rule + the record it is about. */
  id: string;
  rule: string;
  category: FindingCategory;
  severity: Severity;
  property_id: string;
  property_name: string;
  title: string;
  detail: string;
  /** The date the finding is about (due date, expiry, maturity), if any. */
  due_date: string | null;
  /** Days from today until due_date; negative means overdue. */
  days: number | null;
}

export interface SeverityCounts {
  critical: number;
  warning: number;
  info: number;
}

export interface PropertyMetrics {
  property_id: string;
  property_name: string;
  city: string;
  state: string;
  property_type: string;
  usage: string;
  ownership_percentage: number;
  units: number;
  occupied_units: number;
  value: number | null;
  value_as_of: string | null;
  value_basis: "valuation" | "purchase_price" | null;
  debt: number;
  equity: number | null;
  my_equity: number | null;
  ltv: number | null;
  monthly_income: number;
  monthly_debt_service: number;
  monthly_operating_expenses: number;
  monthly_cash_flow: number;
  annual_noi: number;
  cap_rate: number | null;
  appreciation: number | null;
  appreciation_pct: number | null;
  checks: SeverityCounts;
}

export interface PortfolioTotals {
  properties: number;
  units: number;
  occupied_units: number;
  occupancy_rate: number | null;
  total_value: number;
  total_debt: number;
  total_equity: number;
  my_equity: number;
  ltv: number | null;
  monthly_income: number;
  /** Loan payments across every property. */
  monthly_debt_service: number;
  /** Operating costs of investment properties. */
  monthly_operating_expenses: number;
  /** Investment properties only: rent less operating costs and loan payments. */
  monthly_cash_flow: number;
  /** Loan payments of investment properties. */
  rental_debt_service: number;
  /** Homes, second homes and land: monthly operating costs plus loan payments. */
  personal_carrying_cost: number;
  annual_noi: number;
  annual_property_tax: number;
  total_cost_basis: number;
}

export interface PortfolioInput {
  today: string;
  properties: Property[];
  leases: Lease[];
  expenses: Expense[];
  insurance: InsuranceCertificate[];
  loans: Loan[];
  valuations: Valuation[];
}

export interface PortfolioResult {
  generated_on: string;
  findings: Finding[];
  summary: SeverityCounts;
  metrics: PropertyMetrics[];
  totals: PortfolioTotals;
}

// ---------------------------------------------------------------------------
// Date helpers
// ---------------------------------------------------------------------------
const DAY_MS = 86_400_000;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}/;

export function isIsoDate(d: string | null | undefined): d is string {
  return typeof d === "string" && ISO_DATE.test(d);
}

function toUtc(d: string): number {
  const [y, m, day] = d.slice(0, 10).split("-").map(Number);
  return Date.UTC(y, m - 1, day);
}

/** Whole calendar days from `from` to `to` (negative if `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtc(to) - toUtc(from)) / DAY_MS);
}

/** Whole months elapsed from `from` to `to` (0 if `to` is earlier). */
export function wholeMonthsBetween(from: string, to: string): number {
  const [fy, fm, fd] = from.slice(0, 10).split("-").map(Number);
  const [ty, tm, td] = to.slice(0, 10).split("-").map(Number);
  const months = (ty - fy) * 12 + (tm - fm) - (td < fd ? 1 : 0);
  return Math.max(0, months);
}

function addYears(d: string, years: number): string {
  const [y, m, day] = d.slice(0, 10).split("-").map(Number);
  // Clamp Feb 29 to Feb 28 in non-leap years.
  const dt = new Date(Date.UTC(y + years, m - 1, day));
  if (dt.getUTCMonth() !== m - 1) dt.setUTCDate(0);
  return dt.toISOString().slice(0, 10);
}

export function formatUsd(n: number): string {
  const sign = n < 0 ? "-" : "";
  return `${sign}$${Math.round(Math.abs(n)).toLocaleString("en-US")}`;
}

function formatDay(d: string): string {
  const [y, m, day] = d.slice(0, 10).split("-").map(Number);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${months[m - 1]} ${day}, ${y}`;
}

function inDays(days: number): string {
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days > 0) return `in ${days} days`;
  if (days === -1) return "yesterday";
  return `${Math.abs(days)} days ago`;
}

// ---------------------------------------------------------------------------
// Financial helpers
// ---------------------------------------------------------------------------

/**
 * Rolls a loan balance forward from its "as of" date to `today` using the
 * stated rate and monthly principal-and-interest payment, so debt stays
 * current between statements. Returns the stated balance unchanged when
 * there is no payment to amortize with.
 */
export function estimateLoanBalance(loan: Pick<Loan, "current_balance" | "balance_as_of" | "interest_rate" | "monthly_payment">, today: string): number {
  const start = Math.max(0, loan.current_balance || 0);
  const payment = loan.monthly_payment || 0;
  if (start === 0 || payment <= 0 || !isIsoDate(loan.balance_as_of)) return start;

  const months = Math.min(wholeMonthsBetween(loan.balance_as_of, today), 600);
  const monthlyRate = (loan.interest_rate ?? 0) / 100 / 12;
  let balance = start;
  for (let i = 0; i < months; i++) {
    balance = balance * (1 + monthlyRate) - payment;
    if (balance <= 0) return 0;
  }
  // Never report growth from a payment that does not cover interest.
  return Math.min(balance, start);
}

const FREQUENCY_DIVISOR: Record<string, number> = { monthly: 1, quarterly: 3, annually: 12 };

/**
 * Monthly run-rate of recurring expenses by category. Recurring bills are
 * often logged once per occurrence, so each distinct bill (category plus
 * description) counts once, at its most recent amount.
 */
function recurringMonthlyByCategory(expenses: Expense[]): Map<string, number> {
  const latest = new Map<string, Expense>();
  for (const e of expenses) {
    if (!e.recurring) continue;
    const key = `${e.category}|${(e.description || "").trim().toLowerCase()}`;
    const prev = latest.get(key);
    if (!prev || e.date > prev.date) latest.set(key, e);
  }
  const byCategory = new Map<string, number>();
  for (const e of Array.from(latest.values())) {
    const divisor = FREQUENCY_DIVISOR[e.recurring_frequency || "monthly"] ?? 1;
    byCategory.set(e.category, (byCategory.get(e.category) || 0) + e.amount / divisor);
  }
  return byCategory;
}

function isCurrentPolicy(c: InsuranceCertificate, today: string): boolean {
  return c.status === "active" && isIsoDate(c.expiration_date) && c.expiration_date >= today;
}

// ---------------------------------------------------------------------------
// Engine
// ---------------------------------------------------------------------------
const SEVERITY_RANK: Record<Severity, number> = { critical: 0, warning: 1, info: 2 };

export function sortFindings(findings: Finding[]): Finding[] {
  return [...findings].sort((a, b) => {
    const s = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
    if (s !== 0) return s;
    const ad = a.days ?? Number.POSITIVE_INFINITY;
    const bd = b.days ?? Number.POSITIVE_INFINITY;
    if (ad !== bd) return ad - bd;
    return a.property_name.localeCompare(b.property_name);
  });
}

export function countBySeverity(findings: Finding[]): SeverityCounts {
  const counts: SeverityCounts = { critical: 0, warning: 0, info: 0 };
  for (const f of findings) counts[f.severity] += 1;
  return counts;
}

function groupBy<T>(rows: T[], key: (row: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const k = key(row);
    const list = map.get(k);
    if (list) list.push(row);
    else map.set(k, [row]);
  }
  return map;
}

export function evaluatePortfolio(input: PortfolioInput): PortfolioResult {
  const { today } = input;
  const leasesBy = groupBy(input.leases, (r) => r.property_id);
  const expensesBy = groupBy(input.expenses, (r) => r.property_id);
  const insuranceBy = groupBy(input.insurance, (r) => r.property_id);
  const loansBy = groupBy(input.loans, (r) => r.property_id);
  const valuationsBy = groupBy(input.valuations, (r) => r.property_id);

  const findings: Finding[] = [];
  const metrics: PropertyMetrics[] = [];

  for (const p of input.properties) {
    const pf: Finding[] = [];
    const usage = p.usage || "investment";
    const isInvestment = usage === "investment";
    const isLand = usage === "land_hold" || p.property_type === "land";
    const ownership = p.ownership_percentage ?? 100;

    const add = (f: Omit<Finding, "property_id" | "property_name" | "days"> & { days?: number | null }) => {
      pf.push({
        ...f,
        days: f.days ?? (f.due_date ? daysBetween(today, f.due_date) : null),
        property_id: p.id,
        property_name: p.name,
      });
    };

    const leases = leasesBy.get(p.id) || [];
    const expenses = expensesBy.get(p.id) || [];
    const policies = insuranceBy.get(p.id) || [];
    const loans = loansBy.get(p.id) || [];
    const valuations = (valuationsBy.get(p.id) || [])
      .filter((v) => isIsoDate(v.as_of))
      .sort((a, b) => (a.as_of < b.as_of ? 1 : a.as_of > b.as_of ? -1 : b.created_at.localeCompare(a.created_at)));

    // ---------------- Value ----------------
    const latestValuation = valuations[0];
    let value: number | null = null;
    let valueAsOf: string | null = null;
    let valueBasis: PropertyMetrics["value_basis"] = null;
    if (latestValuation) {
      value = latestValuation.value;
      valueAsOf = latestValuation.as_of;
      valueBasis = "valuation";
      const age = daysBetween(latestValuation.as_of, today);
      if (age > THRESHOLDS.valuationStaleDays) {
        const months = Math.floor(age / 30.44);
        add({
          id: `value_stale:${latestValuation.id}`,
          rule: "value_stale",
          category: "valuation",
          severity: "info",
          title: "Market value is out of date",
          detail: `Last value of ${formatUsd(latestValuation.value)} is ${months} months old (${formatDay(latestValuation.as_of)}). Record a fresh estimate so equity and leverage stay accurate.`,
          due_date: null,
        });
      }
    } else if (p.purchase_price) {
      value = p.purchase_price;
      valueAsOf = p.purchase_date;
      valueBasis = "purchase_price";
      add({
        id: `value_from_purchase:${p.id}`,
        rule: "value_from_purchase",
        category: "valuation",
        severity: "info",
        title: "No market value recorded",
        detail: `Using the ${formatUsd(p.purchase_price)} purchase price as the value. Add a current estimate to track appreciation and equity.`,
        due_date: null,
      });
    } else {
      add({
        id: `value_missing:${p.id}`,
        rule: "value_missing",
        category: "valuation",
        severity: "warning",
        title: "No value or purchase price on file",
        detail: "Equity, leverage and cap rate cannot be calculated until a value is recorded.",
        due_date: null,
      });
    }

    if (!p.purchase_price || !p.purchase_date) {
      add({
        id: `purchase_missing:${p.id}`,
        rule: "purchase_missing",
        category: "data",
        severity: "info",
        title: "Purchase details incomplete",
        detail: `Missing ${[!p.purchase_price && "purchase price", !p.purchase_date && "purchase date"].filter(Boolean).join(" and ")}. These drive appreciation and cost-basis figures.`,
        due_date: null,
      });
    }

    // ---------------- Financing ----------------
    let debt = 0;
    let loanPayments = 0;
    for (const loan of loans) {
      const balance = estimateLoanBalance(loan, today);
      debt += balance;
      if (balance > 0 && loan.monthly_payment) loanPayments += loan.monthly_payment;
      const label = `${loan.lender} ${loan.loan_type === "mortgage" ? "mortgage" : loan.loan_type === "heloc" ? "HELOC" : "loan"}`;

      if (isIsoDate(loan.maturity_date) && balance > 0) {
        const d = daysBetween(today, loan.maturity_date);
        if (d < 0) {
          add({
            id: `loan_matured:${loan.id}`,
            rule: "loan_matured",
            category: "financing",
            severity: "critical",
            title: "Loan is past maturity",
            detail: `${label} matured on ${formatDay(loan.maturity_date)} with about ${formatUsd(balance)} still outstanding. Confirm payoff, extension or refinance.`,
            due_date: loan.maturity_date,
          });
        } else if (d <= THRESHOLDS.loanMaturityWarnDays) {
          add({
            id: `loan_maturing:${loan.id}`,
            rule: "loan_maturing",
            category: "financing",
            severity: d <= THRESHOLDS.loanMaturityCriticalDays ? "critical" : "warning",
            title: "Loan maturing",
            detail: `${label} matures ${inDays(d)} (${formatDay(loan.maturity_date)}) with about ${formatUsd(balance)} due. Start refinance or payoff planning.`,
            due_date: loan.maturity_date,
          });
        }
      }

      if (loan.rate_type === "adjustable" && isIsoDate(loan.rate_adjust_date) && balance > 0) {
        const d = daysBetween(today, loan.rate_adjust_date);
        if (d < 0) {
          add({
            id: `rate_reset_passed:${loan.id}`,
            rule: "rate_reset_passed",
            category: "financing",
            severity: "info",
            title: "Rate reset date has passed",
            detail: `${label} was scheduled to reset on ${formatDay(loan.rate_adjust_date)}. Update the new rate, payment and next reset date.`,
            due_date: loan.rate_adjust_date,
          });
        } else if (d <= THRESHOLDS.rateResetWarnDays) {
          add({
            id: `rate_reset:${loan.id}`,
            rule: "rate_reset",
            category: "financing",
            severity: "warning",
            title: "Adjustable rate resets soon",
            detail: `${label}${loan.interest_rate != null ? ` (currently ${loan.interest_rate}%)` : ""} resets ${inDays(d)} on ${formatDay(loan.rate_adjust_date)}. Check the new payment.`,
            due_date: loan.rate_adjust_date,
          });
        }
      }

      if (balance > 0 && isIsoDate(loan.balance_as_of) && daysBetween(loan.balance_as_of, today) > THRESHOLDS.loanBalanceStaleDays) {
        add({
          id: `loan_balance_stale:${loan.id}`,
          rule: "loan_balance_stale",
          category: "financing",
          severity: "info",
          title: "Confirm loan balance",
          detail: `${label} balance was last entered on ${formatDay(loan.balance_as_of)}. The estimate of ${formatUsd(balance)} is amortized forward; confirm it against a recent statement.`,
          due_date: null,
        });
      }
    }

    // ---------------- Leverage ----------------
    const ltv = value && value > 0 ? (debt / value) * 100 : null;
    if (ltv != null && debt > 0) {
      if (ltv > 100) {
        add({
          id: `ltv_underwater:${p.id}`,
          rule: "ltv_underwater",
          category: "financing",
          severity: "critical",
          title: "Debt exceeds value",
          detail: `Estimated debt of ${formatUsd(debt)} is ${ltv.toFixed(0)}% of the ${formatUsd(value!)} value.`,
          due_date: null,
        });
      } else if (ltv > THRESHOLDS.ltvWarnPct) {
        add({
          id: `ltv_high:${p.id}`,
          rule: "ltv_high",
          category: "financing",
          severity: "warning",
          title: "High leverage",
          detail: `Loan-to-value is ${ltv.toFixed(0)}% (${formatUsd(debt)} debt on ${formatUsd(value!)} value), above the ${THRESHOLDS.ltvWarnPct}% guideline.`,
          due_date: null,
        });
      }
    }

    // ---------------- Insurance ----------------
    const current = policies.filter((c) => isCurrentPolicy(c, today));
    if (current.length === 0) {
      const lastExpired = policies
        .filter((c) => isIsoDate(c.expiration_date))
        .sort((a, b) => b.expiration_date.localeCompare(a.expiration_date))[0];
      add({
        id: `insurance_none:${p.id}`,
        rule: "insurance_none",
        category: "insurance",
        severity: "critical",
        title: "No active insurance on file",
        detail: lastExpired
          ? `The most recent policy (${lastExpired.provider}, ${lastExpired.coverage_type.replace(/_/g, " ")}) expired on ${formatDay(lastExpired.expiration_date)}.`
          : "Add the current policy or certificate so coverage can be tracked.",
        due_date: lastExpired?.expiration_date ?? null,
      });
    } else {
      for (const c of current) {
        const d = daysBetween(today, c.expiration_date);
        // Skip if a later policy of the same type is already on file (renewal recorded).
        const renewed = current.some((o) => o.id !== c.id && o.coverage_type === c.coverage_type && o.expiration_date > c.expiration_date);
        if (renewed || d > THRESHOLDS.insuranceNoticeDays) continue;
        add({
          id: `insurance_expiring:${c.id}`,
          rule: "insurance_expiring",
          category: "insurance",
          severity: d <= THRESHOLDS.insuranceWarnDays ? "warning" : "info",
          title: "Insurance renewal coming up",
          detail: `${c.provider} ${c.coverage_type.replace(/_/g, " ")} policy ${c.policy_number} expires ${inDays(d)} (${formatDay(c.expiration_date)}).`,
          due_date: c.expiration_date,
        });
      }

      const propertyCoverage = current
        .filter((c) => c.coverage_type === "property" || c.coverage_type === "landlord")
        .reduce((sum, c) => sum + (c.coverage_amount || 0), 0);
      if (!isLand && value && propertyCoverage > 0 && propertyCoverage < value * (THRESHOLDS.coverageToValueMinPct / 100)) {
        add({
          id: `insurance_low_coverage:${p.id}`,
          rule: "insurance_low_coverage",
          category: "insurance",
          severity: "info",
          title: "Property coverage looks low",
          detail: `Property coverage of ${formatUsd(propertyCoverage)} is ${((propertyCoverage / value) * 100).toFixed(0)}% of the ${formatUsd(value)} value. Confirm it reflects replacement cost.`,
          due_date: null,
        });
      }
    }

    // ---------------- Leases & occupancy ----------------
    const activeLeases = leases.filter((l) => l.status === "active");
    const inPlace = activeLeases.filter((l) => !isIsoDate(l.lease_start) || l.lease_start <= today);
    const monthlyIncome = inPlace.reduce((sum, l) => sum + (l.monthly_rent || 0), 0);
    const units = Math.max(0, p.units || 0);
    const occupied = Math.min(inPlace.length, units);

    for (const l of activeLeases) {
      if (!isIsoDate(l.lease_end)) continue;
      const tenant = `${l.tenant_name}${l.unit_number ? ` (unit ${l.unit_number})` : ""}`;
      const d = daysBetween(today, l.lease_end);
      if (d < 0) {
        add({
          id: `lease_holdover:${l.id}`,
          rule: "lease_holdover",
          category: "leases",
          severity: "critical",
          title: "Lease ended but still marked active",
          detail: `${tenant} lease ended on ${formatDay(l.lease_end)}. Renew, convert to month-to-month, or mark it expired.`,
          due_date: l.lease_end,
        });
        continue;
      }
      if (d <= THRESHOLDS.leaseNoticeDays) {
        add({
          id: `lease_expiring:${l.id}`,
          rule: "lease_expiring",
          category: "leases",
          severity: d <= THRESHOLDS.leaseWarnDays ? "warning" : "info",
          title: "Lease expiring",
          detail: `${tenant} at ${formatUsd(l.monthly_rent)}/mo ends ${inDays(d)} (${formatDay(l.lease_end)}).`,
          due_date: l.lease_end,
        });
      }

      if (l.escalation_rate > 0 && isIsoDate(l.lease_start) && l.lease_start <= today) {
        const yearsIn = Number(today.slice(0, 4)) - Number(l.lease_start.slice(0, 4));
        let next = addYears(l.lease_start, yearsIn);
        if (next <= today) next = addYears(l.lease_start, yearsIn + 1);
        const dn = daysBetween(today, next);
        if (dn <= THRESHOLDS.escalationNoticeDays && next < l.lease_end) {
          const newRent = l.monthly_rent * (1 + l.escalation_rate / 100);
          add({
            id: `lease_escalation:${l.id}:${next}`,
            rule: "lease_escalation",
            category: "leases",
            severity: "info",
            title: "Scheduled rent increase",
            detail: `${tenant} rent steps up ${l.escalation_rate}% ${inDays(dn)} (${formatDay(next)}): ${formatUsd(l.monthly_rent)} to about ${formatUsd(newRent)}/mo. Update the lease record once billed.`,
            due_date: next,
          });
        }
      }
    }

    if (isInvestment && !isLand && units > occupied) {
      const vacant = units - occupied;
      const avgRent = inPlace.length > 0 ? monthlyIncome / inPlace.length : 0;
      add({
        id: `vacancy:${p.id}`,
        rule: "vacancy",
        category: "occupancy",
        severity: "warning",
        title: vacant === units ? "Property is fully vacant" : "Vacant units",
        detail: `${vacant} of ${units} unit${units === 1 ? "" : "s"} without an active lease${avgRent > 0 ? `, roughly ${formatUsd(avgRent * vacant)}/mo of rent at current average` : ""}.`,
        due_date: null,
      });
    }

    // ---------------- Bills ----------------
    for (const e of expenses) {
      if (e.paid) continue;
      const due = isIsoDate(e.due_date) ? e.due_date : isIsoDate(e.date) ? e.date : null;
      if (!due) continue;
      const d = daysBetween(today, due);
      if (d < 0) {
        add({
          id: `bill_overdue:${e.id}`,
          rule: "bill_overdue",
          category: "bills",
          severity: "critical",
          title: "Overdue bill",
          detail: `${e.description} (${e.category}) for ${formatUsd(e.amount)}${e.vendor ? ` to ${e.vendor}` : ""} was due ${formatDay(due)}.`,
          due_date: due,
        });
      } else if (d <= THRESHOLDS.billWarnDays) {
        add({
          id: `bill_due:${e.id}`,
          rule: "bill_due",
          category: "bills",
          severity: "warning",
          title: "Bill due soon",
          detail: `${e.description} for ${formatUsd(e.amount)}${e.vendor ? ` to ${e.vendor}` : ""} is due ${inDays(d)}.`,
          due_date: due,
        });
      }
    }

    // ---------------- Property tax ----------------
    const recurring = recurringMonthlyByCategory(expenses);
    if (isIsoDate(p.next_tax_due_date)) {
      const d = daysBetween(today, p.next_tax_due_date);
      if (d < 0) {
        add({
          id: `tax_date_passed:${p.id}:${p.next_tax_due_date}`,
          rule: "tax_date_passed",
          category: "tax",
          severity: "warning",
          title: "Property tax due date has passed",
          detail: `Taxes were due ${formatDay(p.next_tax_due_date)}. Confirm payment, then set the next installment date.`,
          due_date: p.next_tax_due_date,
        });
      } else if (d <= THRESHOLDS.taxNoticeDays) {
        const installment = p.annual_property_tax ? ` Quarterly installment is about ${formatUsd(p.annual_property_tax / 4)}.` : "";
        add({
          id: `tax_due:${p.id}:${p.next_tax_due_date}`,
          rule: "tax_due",
          category: "tax",
          severity: d <= THRESHOLDS.taxWarnDays ? "warning" : "info",
          title: "Property tax due",
          detail: `Next payment is due ${inDays(d)} (${formatDay(p.next_tax_due_date)}).${installment}`,
          due_date: p.next_tax_due_date,
        });
      }
    } else if (!p.annual_property_tax && !recurring.has("tax")) {
      add({
        id: `tax_missing:${p.id}`,
        rule: "tax_missing",
        category: "data",
        severity: "info",
        title: "Property tax not set up",
        detail: "Add the annual tax and next due date to get payment reminders and accurate cash flow.",
        due_date: null,
      });
    }

    // ---------------- Cash flow (monthly run rate) ----------------
    const insurancePremiums = current.reduce((sum, c) => sum + (c.premium || 0), 0);
    const taxMonthly = p.annual_property_tax ? p.annual_property_tax / 12 : recurring.get("tax") || 0;
    const insuranceMonthly = insurancePremiums > 0 ? insurancePremiums / 12 : recurring.get("insurance") || 0;
    const hoaMonthly = p.hoa_monthly ? p.hoa_monthly : recurring.get("hoa") || 0;
    let otherOpex = 0;
    for (const [category, amount] of Array.from(recurring.entries())) {
      if (!["tax", "insurance", "hoa", "mortgage"].includes(category)) otherOpex += amount;
    }
    const debtService = loanPayments > 0 ? loanPayments : recurring.get("mortgage") || 0;
    const opex = taxMonthly + insuranceMonthly + hoaMonthly + otherOpex;
    const cashFlow = monthlyIncome - opex - debtService;
    const annualNoi = (monthlyIncome - opex) * 12;

    if (isInvestment && cashFlow < 0 && (monthlyIncome > 0 || debtService > 0)) {
      add({
        id: `cash_flow_negative:${p.id}`,
        rule: "cash_flow_negative",
        category: "cash_flow",
        severity: "warning",
        title: "Negative cash flow",
        detail: `Estimated ${formatUsd(cashFlow)}/mo: rent ${formatUsd(monthlyIncome)} less operating costs ${formatUsd(opex)} and debt service ${formatUsd(debtService)}.`,
        due_date: null,
      });
    }

    const equity = value != null ? value - debt : null;
    const appreciation = valueBasis === "valuation" && value != null && p.purchase_price ? value - p.purchase_price : null;

    const sorted = sortFindings(pf);
    findings.push(...sorted);
    metrics.push({
      property_id: p.id,
      property_name: p.name,
      city: p.city,
      state: p.state,
      property_type: p.property_type,
      usage,
      ownership_percentage: ownership,
      units,
      occupied_units: occupied,
      value,
      value_as_of: valueAsOf,
      value_basis: valueBasis,
      debt,
      equity,
      my_equity: equity != null ? equity * (ownership / 100) : null,
      ltv,
      monthly_income: monthlyIncome,
      monthly_debt_service: debtService,
      monthly_operating_expenses: opex,
      monthly_cash_flow: cashFlow,
      annual_noi: annualNoi,
      cap_rate: isInvestment && value && value > 0 && monthlyIncome > 0 ? (annualNoi / value) * 100 : null,
      appreciation,
      appreciation_pct: appreciation != null && p.purchase_price ? (appreciation / p.purchase_price) * 100 : null,
      checks: countBySeverity(sorted),
    });
  }

  const sum = (pick: (m: PropertyMetrics) => number | null) => metrics.reduce((s, m) => s + (pick(m) ?? 0), 0);
  const sumIf = (rental: boolean, pick: (m: PropertyMetrics) => number) =>
    metrics.reduce((s, m) => s + ((m.usage === "investment") === rental ? pick(m) : 0), 0);
  const rentableUnits = metrics.filter((m) => m.usage === "investment" && m.property_type !== "land");
  const totalUnits = rentableUnits.reduce((s, m) => s + m.units, 0);
  const occupiedUnits = rentableUnits.reduce((s, m) => s + m.occupied_units, 0);
  const totalValue = sum((m) => m.value);
  const totalDebt = sum((m) => m.debt);

  const totals: PortfolioTotals = {
    properties: metrics.length,
    units: totalUnits,
    occupied_units: occupiedUnits,
    occupancy_rate: totalUnits > 0 ? (occupiedUnits / totalUnits) * 100 : null,
    total_value: totalValue,
    total_debt: totalDebt,
    total_equity: sum((m) => m.equity),
    my_equity: sum((m) => m.my_equity),
    ltv: totalValue > 0 ? (totalDebt / totalValue) * 100 : null,
    monthly_income: sum((m) => m.monthly_income),
    monthly_debt_service: sum((m) => m.monthly_debt_service),
    monthly_operating_expenses: sumIf(true, (m) => m.monthly_operating_expenses),
    monthly_cash_flow: sumIf(true, (m) => m.monthly_cash_flow),
    rental_debt_service: sumIf(true, (m) => m.monthly_debt_service),
    personal_carrying_cost: sumIf(false, (m) => m.monthly_operating_expenses + m.monthly_debt_service),
    annual_noi: sumIf(true, (m) => m.annual_noi),
    annual_property_tax: input.properties.reduce((s, p) => s + (p.annual_property_tax || 0), 0),
    total_cost_basis: input.properties.reduce((s, p) => s + (p.purchase_price || 0), 0),
  };

  const allSorted = sortFindings(findings);
  return {
    generated_on: today,
    findings: allSorted,
    summary: countBySeverity(allSorted),
    metrics,
    totals,
  };
}

/** Today's date as YYYY-MM-DD in the server's local time zone. */
export function localToday(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
