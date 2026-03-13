import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    const searchParams = request.nextUrl.searchParams;
    const reportType = searchParams.get("report_type");
    const propertyId = searchParams.get("property_id");
    const startDate = searchParams.get("start_date");
    const endDate = searchParams.get("end_date");

    if (!reportType) {
      return NextResponse.json({ error: "report_type is required" }, { status: 400 });
    }

    switch (reportType) {
      case "profit_loss":
        return NextResponse.json(generateProfitLoss(db, propertyId, startDate, endDate));
      case "balance_sheet":
        return NextResponse.json(generateBalanceSheet(db, propertyId));
      case "rent_roll":
        return NextResponse.json(generateRentRoll(db, propertyId));
      case "expense_summary":
        return NextResponse.json(generateExpenseSummary(db, propertyId, startDate, endDate));
      case "investor_summary":
        return NextResponse.json(generateInvestorSummary(db, propertyId));
      case "portfolio_overview":
        return NextResponse.json(generatePortfolioOverview(db));
      default:
        return NextResponse.json({ error: `Unknown report_type: ${reportType}` }, { status: 400 });
    }
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}

function generateProfitLoss(db: any, propertyId: string | null, startDate: string | null, endDate: string | null) {
  const start_date = startDate || new Date(new Date().getFullYear(), 0, 1).toISOString().split("T")[0];
  const end_date = endDate || new Date().toISOString().split("T")[0];
  const property_id = propertyId || "";

  // Get all leases active during the period
  let leasesQuery = `SELECT l.monthly_rent, l.lease_start, l.lease_end
    FROM leases l WHERE l.status = 'active'
    AND l.lease_start <= ? AND l.lease_end >= ?`;
  const leaseParams: string[] = [end_date, start_date];

  if (property_id) {
    leasesQuery += ` AND l.property_id = ?`;
    leaseParams.push(property_id);
  }

  const leases = db.prepare(leasesQuery).all(...leaseParams) as Array<{monthly_rent: number; lease_start: string; lease_end: string}>;

  // Get expenses by month
  let expensesQuery = `SELECT strftime('%Y-%m', e.date) as month, SUM(e.amount) as total
    FROM expenses e WHERE e.date BETWEEN ? AND ?`;
  const expenseParams: string[] = [start_date, end_date];

  if (property_id) {
    expensesQuery += ` AND e.property_id = ?`;
    expenseParams.push(property_id);
  }
  expensesQuery += ` GROUP BY strftime('%Y-%m', e.date)`;

  const expensesByMonth = db.prepare(expensesQuery).all(...expenseParams) as Array<{month: string; total: number}>;
  const expenseMap = new Map(expensesByMonth.map(e => [e.month, e.total]));

  // Generate monthly data
  const monthly: Array<{month: string; income: number; expenses: number; net: number}> = [];
  const startD = new Date(start_date + "T00:00:00");
  const endD = new Date(end_date + "T00:00:00");
  const current = new Date(startD.getFullYear(), startD.getMonth(), 1);

  let totalIncome = 0;
  let totalExpenses = 0;

  while (current <= endD) {
    const monthStr = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, '0')}`;
    const monthStart = `${monthStr}-01`;
    const lastDay = new Date(current.getFullYear(), current.getMonth() + 1, 0).getDate();
    const monthEnd = `${monthStr}-${lastDay}`;

    // Sum rent from all leases active during this month
    let monthIncome = 0;
    for (const lease of leases) {
      if (lease.lease_start <= monthEnd && lease.lease_end >= monthStart) {
        monthIncome += lease.monthly_rent;
      }
    }

    const monthExpenses = expenseMap.get(monthStr) || 0;

    monthly.push({
      month: monthStr,
      income: monthIncome,
      expenses: monthExpenses,
      net: monthIncome - monthExpenses,
    });

    totalIncome += monthIncome;
    totalExpenses += monthExpenses;

    current.setMonth(current.getMonth() + 1);
  }

  return {
    total_income: totalIncome,
    total_expenses: totalExpenses,
    net_income: totalIncome - totalExpenses,
    monthly,
  };
}

function generateBalanceSheet(db: any, propertyId: string | null) {
  const propertyCondition = propertyId ? "WHERE p.id = ?" : "";
  const params = propertyId ? [propertyId] : [];

  // Assets: property values
  const properties = db.prepare(`
    SELECT p.id, p.name, p.purchase_price, p.units,
      (SELECT COALESCE(SUM(monthly_rent), 0) FROM leases WHERE property_id = p.id AND status = 'active') as monthly_income
    FROM properties p
    ${propertyCondition}
    ORDER BY p.name
  `).all(...params) as any[];

  const totalAssets = properties.reduce((sum: number, p: any) => sum + (p.purchase_price || 0), 0);

  // Liabilities: unpaid expenses
  const expenseCondition = propertyId ? "WHERE e.property_id = ? AND e.paid = 0" : "WHERE e.paid = 0";
  const expenseParams = propertyId ? [propertyId] : [];

  const unpaidExpenses = db.prepare(`
    SELECT COALESCE(SUM(e.amount), 0) as total
    FROM expenses e
    ${expenseCondition}
  `).get(...expenseParams) as any;

  const totalLiabilities = unpaidExpenses.total;

  // Equity: total investments
  const investmentCondition = propertyId ? "WHERE pi.property_id = ?" : "";
  const investmentParams = propertyId ? [propertyId] : [];

  const totalInvestments = db.prepare(`
    SELECT COALESCE(SUM(pi.investment_amount), 0) as total
    FROM property_investors pi
    ${investmentCondition}
  `).get(...investmentParams) as any;

  return {
    report_type: "balance_sheet",
    property_id: propertyId,
    assets: {
      properties,
      total: totalAssets,
    },
    liabilities: {
      unpaid_expenses: unpaidExpenses.total,
      total: totalLiabilities,
    },
    equity: {
      total_investments: totalInvestments.total,
      retained_earnings: totalAssets - totalLiabilities - totalInvestments.total,
      total: totalAssets - totalLiabilities,
    },
  };
}

function generateRentRoll(db: any, propertyId: string | null) {
  const conditions: string[] = ["l.status = 'active'"];
  const params: string[] = [];

  if (propertyId) {
    conditions.push("l.property_id = ?");
    params.push(propertyId);
  }

  const where = conditions.length > 0 ? "WHERE " + conditions.join(" AND ") : "";

  const leases = db.prepare(`
    SELECT l.id, l.tenant_name, l.unit_number, l.monthly_rent,
           l.security_deposit, l.lease_start, l.lease_end,
           l.rent_due_day, l.status, l.escalation_rate,
           l.property_id, p.name as property_name, p.address as property_address
    FROM leases l
    LEFT JOIN properties p ON l.property_id = p.id
    ${where}
    ORDER BY p.name, l.unit_number, l.tenant_name
  `).all(...params) as any[];

  const totalMonthlyRent = leases.reduce((sum: number, l: any) => sum + l.monthly_rent, 0);
  const totalAnnualRent = totalMonthlyRent * 12;

  return {
    report_type: "rent_roll",
    property_id: propertyId,
    leases,
    summary: {
      total_leases: leases.length,
      total_monthly_rent: totalMonthlyRent,
      total_annual_rent: totalAnnualRent,
      average_rent: leases.length > 0 ? totalMonthlyRent / leases.length : 0,
    },
  };
}

function generateExpenseSummary(db: any, propertyId: string | null, startDate: string | null, endDate: string | null) {
  const conditions: string[] = [];
  const params: string[] = [];

  if (propertyId) {
    conditions.push("e.property_id = ?");
    params.push(propertyId);
  }
  if (startDate) {
    conditions.push("e.date >= ?");
    params.push(startDate);
  }
  if (endDate) {
    conditions.push("e.date <= ?");
    params.push(endDate);
  }

  const where = conditions.length > 0 ? "WHERE " + conditions.join(" AND ") : "";

  // Expenses grouped by category
  const byCategory = db.prepare(`
    SELECT
      e.category,
      SUM(e.amount) as total_amount,
      COUNT(*) as expense_count,
      AVG(e.amount) as average_amount,
      MIN(e.amount) as min_amount,
      MAX(e.amount) as max_amount
    FROM expenses e
    ${where}
    GROUP BY e.category
    ORDER BY total_amount DESC
  `).all(...params) as any[];

  // Monthly breakdown
  const byMonth = db.prepare(`
    SELECT
      strftime('%Y-%m', e.date) as month,
      SUM(e.amount) as total_amount,
      COUNT(*) as expense_count
    FROM expenses e
    ${where}
    GROUP BY strftime('%Y-%m', e.date)
    ORDER BY month DESC
  `).all(...params) as any[];

  // Year-over-year comparison if data exists
  const yoyParams = propertyId ? [propertyId] : [];
  const yoyCondition = propertyId ? "WHERE e.property_id = ?" : "";

  const yearlyTotals = db.prepare(`
    SELECT
      strftime('%Y', e.date) as year,
      SUM(e.amount) as total_amount,
      COUNT(*) as expense_count
    FROM expenses e
    ${yoyCondition}
    GROUP BY strftime('%Y', e.date)
    ORDER BY year DESC
  `).all(...yoyParams) as any[];

  const totalExpenses = byCategory.reduce((sum: number, c: any) => sum + c.total_amount, 0);

  return {
    report_type: "expense_summary",
    property_id: propertyId,
    start_date: startDate,
    end_date: endDate,
    by_category: byCategory,
    by_month: byMonth,
    year_over_year: yearlyTotals,
    summary: {
      total_expenses: totalExpenses,
      category_count: byCategory.length,
      average_per_category: byCategory.length > 0 ? totalExpenses / byCategory.length : 0,
    },
  };
}

function generateInvestorSummary(db: any, propertyId: string | null) {
  const conditions: string[] = [];
  const params: string[] = [];

  if (propertyId) {
    conditions.push("pi.property_id = ?");
    params.push(propertyId);
  }

  const where = conditions.length > 0 ? "WHERE " + conditions.join(" AND ") : "";

  // Get all investors with their property relationships
  const investorProperties = db.prepare(`
    SELECT
      i.id as investor_id,
      i.name as investor_name,
      i.email,
      i.company,
      pi.property_id,
      p.name as property_name,
      pi.ownership_percentage,
      pi.investment_amount,
      pi.role,
      pi.distribution_preference
    FROM property_investors pi
    JOIN investors i ON pi.investor_id = i.id
    JOIN properties p ON pi.property_id = p.id
    ${where}
    ORDER BY i.name, p.name
  `).all(...params) as any[];

  // Group by investor
  const investorMap = new Map<string, any>();
  for (const row of investorProperties) {
    if (!investorMap.has(row.investor_id)) {
      investorMap.set(row.investor_id, {
        investor_id: row.investor_id,
        investor_name: row.investor_name,
        email: row.email,
        company: row.company,
        properties: [],
        total_investment: 0,
        estimated_annual_return: 0,
      });
    }
    const investor = investorMap.get(row.investor_id)!;

    // Calculate NOI for this property
    const propertyNoi = calculatePropertyNoi(db, row.property_id);
    const estimatedReturn = propertyNoi * (row.ownership_percentage / 100);

    investor.properties.push({
      property_id: row.property_id,
      property_name: row.property_name,
      ownership_percentage: row.ownership_percentage,
      investment_amount: row.investment_amount,
      role: row.role,
      distribution_preference: row.distribution_preference,
      property_noi: propertyNoi,
      estimated_annual_return: estimatedReturn,
    });

    investor.total_investment += row.investment_amount || 0;
    investor.estimated_annual_return += estimatedReturn;
  }

  const investors = Array.from(investorMap.values());

  return {
    report_type: "investor_summary",
    property_id: propertyId,
    investors,
    summary: {
      total_investors: investors.length,
      total_investment: investors.reduce((sum: number, i: any) => sum + i.total_investment, 0),
      total_estimated_returns: investors.reduce((sum: number, i: any) => sum + i.estimated_annual_return, 0),
    },
  };
}

function generatePortfolioOverview(db: any) {
  // Total portfolio value
  const portfolioValue = db.prepare(`
    SELECT COALESCE(SUM(purchase_price), 0) as total_value,
           COALESCE(SUM(units), 0) as total_units,
           COUNT(*) as property_count
    FROM properties
  `).get() as any;

  // Occupancy: active leases vs total units
  const occupancy = db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM leases WHERE status = 'active') as occupied_units,
      (SELECT COALESCE(SUM(units), 0) FROM properties) as total_units
  `).get() as any;

  const occupancyRate = occupancy.total_units > 0
    ? (occupancy.occupied_units / occupancy.total_units) * 100
    : 0;

  // Total income from active leases (annualized)
  const income = db.prepare(`
    SELECT COALESCE(SUM(monthly_rent), 0) as monthly_income
    FROM leases
    WHERE status = 'active'
  `).get() as any;

  const annualIncome = income.monthly_income * 12;

  // Total expenses (current year)
  const currentYear = new Date().getFullYear().toString();
  const expenses = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) as total_expenses
    FROM expenses
    WHERE strftime('%Y', date) = ?
  `).get(currentYear) as any;

  // Expense breakdown by category across all properties
  const expenseBreakdown = db.prepare(`
    SELECT category, SUM(amount) as total_amount, COUNT(*) as count
    FROM expenses
    WHERE strftime('%Y', date) = ?
    GROUP BY category
    ORDER BY total_amount DESC
  `).all(currentYear) as any[];

  // NOI
  const noi = annualIncome - expenses.total_expenses;

  // Properties summary
  const properties = db.prepare(`
    SELECT p.id, p.name, p.address, p.city, p.state, p.property_type, p.units,
           p.purchase_price,
           (SELECT COALESCE(SUM(monthly_rent), 0) FROM leases WHERE property_id = p.id AND status = 'active') as monthly_income,
           (SELECT COUNT(*) FROM leases WHERE property_id = p.id AND status = 'active') as active_leases
    FROM properties p
    ORDER BY p.name
  `).all() as any[];

  return {
    report_type: "portfolio_overview",
    portfolio: {
      total_value: portfolioValue.total_value,
      total_units: portfolioValue.total_units,
      property_count: portfolioValue.property_count,
      occupancy_rate: Math.round(occupancyRate * 100) / 100,
      occupied_units: occupancy.occupied_units,
    },
    financials: {
      annual_income: annualIncome,
      monthly_income: income.monthly_income,
      annual_expenses: expenses.total_expenses,
      noi,
      cap_rate: portfolioValue.total_value > 0
        ? Math.round((noi / portfolioValue.total_value) * 10000) / 100
        : 0,
    },
    expense_breakdown: expenseBreakdown,
    properties,
  };
}

function calculatePropertyNoi(db: any, propertyId: string): number {
  const income = db.prepare(`
    SELECT COALESCE(SUM(monthly_rent), 0) as monthly_income
    FROM leases
    WHERE property_id = ? AND status = 'active'
  `).get(propertyId) as any;

  const currentYear = new Date().getFullYear().toString();
  const expenses = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) as total_expenses
    FROM expenses
    WHERE property_id = ? AND strftime('%Y', date) = ?
  `).get(propertyId, currentYear) as any;

  return (income.monthly_income * 12) - expenses.total_expenses;
}
