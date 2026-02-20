import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(req: NextRequest) {
  const db = getDb();
  const propertyId = req.nextUrl.searchParams.get("property_id");
  const months = parseInt(req.nextUrl.searchParams.get("months") || "12");

  const cashflow = [];
  const now = new Date();

  for (let i = months - 1; i >= 0; i--) {
    const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const yearMonth = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const monthStart = `${yearMonth}-01`;
    const nextMonth = new Date(date.getFullYear(), date.getMonth() + 1, 1);
    const monthEnd = `${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, "0")}-01`;

    let incomeQuery = `
      SELECT COALESCE(SUM(monthly_rent), 0) as total
      FROM leases
      WHERE status = 'active'
        AND lease_start <= ?
        AND lease_end >= ?
    `;
    const incomeParams: string[] = [monthEnd, monthStart];

    let expenseQuery = `
      SELECT COALESCE(SUM(amount), 0) as total
      FROM expenses
      WHERE date >= ? AND date < ?
    `;
    const expenseParams: string[] = [monthStart, monthEnd];

    if (propertyId) {
      incomeQuery += " AND property_id = ?";
      incomeParams.push(propertyId);
      expenseQuery += " AND property_id = ?";
      expenseParams.push(propertyId);
    }

    const income = db.prepare(incomeQuery).get(...incomeParams) as { total: number };
    const expenses = db.prepare(expenseQuery).get(...expenseParams) as { total: number };

    cashflow.push({
      month: yearMonth,
      total_income: income.total,
      total_expenses: expenses.total,
      net_cash_flow: income.total - expenses.total,
    });
  }

  // Investment metrics
  const totalIncome = cashflow.reduce((sum, m) => sum + m.total_income, 0);
  const totalExpenses = cashflow.reduce((sum, m) => sum + m.total_expenses, 0);
  const noi = totalIncome - totalExpenses;

  let purchasePrice: number | null = null;
  if (propertyId) {
    const prop = db.prepare("SELECT purchase_price FROM properties WHERE id = ?").get(propertyId) as { purchase_price: number | null } | undefined;
    purchasePrice = prop?.purchase_price || null;
  } else {
    const result = db.prepare("SELECT COALESCE(SUM(purchase_price), 0) as total FROM properties WHERE purchase_price IS NOT NULL").get() as { total: number };
    purchasePrice = result.total || null;
  }

  // Calculate active lease units vs total units
  let totalUnits = 0;
  let occupiedUnits = 0;

  if (propertyId) {
    const prop = db.prepare("SELECT units FROM properties WHERE id = ?").get(propertyId) as { units: number } | undefined;
    totalUnits = prop?.units || 1;
    const activeLeases = db.prepare("SELECT COUNT(*) as count FROM leases WHERE property_id = ? AND status = 'active'").get(propertyId) as { count: number };
    occupiedUnits = activeLeases.count;
  } else {
    const unitsResult = db.prepare("SELECT COALESCE(SUM(units), 0) as total FROM properties").get() as { total: number };
    totalUnits = unitsResult.total || 1;
    const activeLeases = db.prepare("SELECT COUNT(*) as count FROM leases WHERE status = 'active'").get() as { count: number };
    occupiedUnits = activeLeases.count;
  }

  const annualizedNoi = (noi / months) * 12;
  const capRate = purchasePrice ? (annualizedNoi / purchasePrice) * 100 : null;
  const cashOnCash = purchasePrice ? (annualizedNoi / purchasePrice) * 100 : null;
  const monthlyAvgCashFlow = noi / months;
  const occupancyRate = totalUnits > 0 ? (Math.min(occupiedUnits, totalUnits) / totalUnits) * 100 : 0;
  const expenseRatio = totalIncome > 0 ? (totalExpenses / totalIncome) * 100 : 0;

  return NextResponse.json({
    cashflow,
    metrics: {
      total_income: totalIncome,
      total_expenses: totalExpenses,
      noi,
      cap_rate: capRate,
      cash_on_cash: cashOnCash,
      monthly_cash_flow: monthlyAvgCashFlow,
      occupancy_rate: occupancyRate,
      expense_ratio: expenseRatio,
    },
  });
}
