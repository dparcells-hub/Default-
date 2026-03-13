"use client";

import { useEffect, useState, useCallback } from "react";
import {
  BarChart3, TrendingUp, DollarSign, Users, Building2, Download,
  PieChart, FileText, Calendar,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart as RechartsPie, Pie, Cell, Legend,
  ComposedChart, Line,
} from "recharts";

interface Property {
  id: string;
  name: string;
}

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n);
}

function formatDate(d: string) {
  return new Date(d + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

const COLORS = ["#2563eb", "#16a34a", "#f59e0b", "#dc2626", "#7c3aed", "#0891b2", "#db2777", "#ea580c", "#84cc16", "#6366f1"];

type ReportType = "portfolio_overview" | "profit_loss" | "rent_roll" | "expense_summary" | "investor_summary";

export default function ReportsPage() {
  const [reportType, setReportType] = useState<ReportType>("portfolio_overview");
  const [properties, setProperties] = useState<Property[]>([]);
  const [propertyId, setPropertyId] = useState("");
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - 1);
    return d.toISOString().split("T")[0];
  });
  const [endDate, setEndDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [reportData, setReportData] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/properties").then((r) => r.json()).then(setProperties);
  }, []);

  const loadReport = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({
      report_type: reportType,
      start_date: startDate,
      end_date: endDate,
    });
    if (propertyId) params.set("property_id", propertyId);
    try {
      const res = await fetch(`/api/reports?${params}`);
      const data = await res.json();
      setReportData(data);
    } catch {
      setReportData(null);
    } finally {
      setLoading(false);
    }
  }, [reportType, propertyId, startDate, endDate]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  function exportCSV() {
    if (!reportData) return;
    let csv = "";
    const data = reportData as Record<string, unknown>;

    if (reportType === "portfolio_overview" && Array.isArray((data as any).properties)) {
      csv = "Property,Units,Monthly Income,Active Leases\n";
      for (const p of (data as any).properties) {
        csv += `"${p.name}",${p.units},${p.monthly_income},${p.active_leases}\n`;
      }
    } else if (reportType === "rent_roll" && Array.isArray((data as any).leases)) {
      csv = "Property,Tenant,Unit,Monthly Rent,Start,End,Status\n";
      for (const l of (data as any).leases) {
        csv += `"${l.property_name}","${l.tenant_name}","${l.unit_number || ""}",${l.monthly_rent},"${l.lease_start}","${l.lease_end}","${l.status}"\n`;
      }
    } else if (reportType === "expense_summary" && Array.isArray((data as any).by_category)) {
      csv = "Category,Total,Count,Average\n";
      for (const c of (data as any).by_category) {
        csv += `"${c.category}",${c.total_amount},${c.expense_count},${c.average_amount}\n`;
      }
    } else if (reportType === "profit_loss" && Array.isArray((data as any).monthly)) {
      csv = "Month,Income,Expenses,Net\n";
      for (const m of (data as any).monthly) {
        csv += `"${m.month}",${m.income},${m.expenses},${m.net}\n`;
      }
    } else if (reportType === "investor_summary" && Array.isArray((data as any).investors)) {
      csv = "Investor,Company,Properties,Total Investment,Est. Annual Return\n";
      for (const inv of (data as any).investors) {
        csv += `"${inv.investor_name}","${inv.company || ""}",${inv.properties.length},${inv.total_investment},${inv.estimated_annual_return}\n`;
      }
    }

    if (csv) {
      const blob = new Blob([csv], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${reportType}_report.csv`;
      a.click();
      URL.revokeObjectURL(url);
    }
  }

  const reports: { key: ReportType; label: string; icon: React.ReactNode; desc: string }[] = [
    { key: "portfolio_overview", label: "Portfolio Overview", icon: <Building2 size={16} />, desc: "High-level portfolio metrics and breakdown" },
    { key: "profit_loss", label: "Profit & Loss", icon: <TrendingUp size={16} />, desc: "Income vs expenses over time" },
    { key: "rent_roll", label: "Rent Roll", icon: <FileText size={16} />, desc: "All active leases and tenants" },
    { key: "expense_summary", label: "Expense Summary", icon: <PieChart size={16} />, desc: "Expenses by category" },
    { key: "investor_summary", label: "Investor Summary", icon: <Users size={16} />, desc: "Investor returns and distributions" },
  ];

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
        <div>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700 }}>Financial Reports</h1>
          <p style={{ color: "#64748b", fontSize: "0.875rem", marginTop: "0.25rem" }}>
            Analyze your portfolio performance
          </p>
        </div>
        <button className="btn btn-secondary" onClick={exportCSV} disabled={!reportData}>
          <Download size={16} /> Export CSV
        </button>
      </div>

      {/* Report Type Selector */}
      <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1.5rem", flexWrap: "wrap" }}>
        {reports.map((r) => (
          <button
            key={r.key}
            className={`btn btn-sm ${reportType === r.key ? "btn-primary" : "btn-secondary"}`}
            onClick={() => setReportType(r.key)}
          >
            {r.icon} {r.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="card" style={{ marginBottom: "1.5rem" }}>
        <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", alignItems: "flex-end" }}>
          <div>
            <label className="label">Property</label>
            <select className="input" value={propertyId} onChange={(e) => setPropertyId(e.target.value)} style={{ minWidth: "200px" }}>
              <option value="">All Properties</option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Start Date</label>
            <input className="input" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div>
            <label className="label">End Date</label>
            <input className="input" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: "center", padding: "3rem", color: "#64748b" }}>Loading report...</div>
      ) : !reportData ? (
        <div style={{ textAlign: "center", padding: "3rem", color: "#64748b" }}>Select a report to view</div>
      ) : (
        <div>
          {reportType === "portfolio_overview" && <PortfolioOverview data={reportData} />}
          {reportType === "profit_loss" && <ProfitLossReport data={reportData} />}
          {reportType === "rent_roll" && <RentRollReport data={reportData} />}
          {reportType === "expense_summary" && <ExpenseSummaryReport data={reportData} />}
          {reportType === "investor_summary" && <InvestorSummaryReport data={reportData} />}
        </div>
      )}
    </div>
  );
}

function PortfolioOverview({ data }: { data: Record<string, unknown> }) {
  const raw = data as {
    portfolio?: { total_value: number; total_units: number; property_count: number; occupancy_rate: number };
    financials?: { annual_income: number; monthly_income: number; annual_expenses: number; noi: number; cap_rate: number };
    expense_breakdown?: Array<{ category: string; total_amount: number }>;
    properties?: Array<{ name: string; monthly_income: number; active_leases: number; units: number; purchase_price: number }>;
  };

  const portfolio = raw.portfolio || { total_value: 0, total_units: 0, property_count: 0, occupancy_rate: 0 };
  const financials = raw.financials || { annual_income: 0, monthly_income: 0, annual_expenses: 0, noi: 0, cap_rate: 0 };
  const expenseBreakdown = (raw.expense_breakdown || []).map(e => ({ category: e.category, total: e.total_amount }));
  const propertyPerformance = (raw.properties || []).map(p => ({
    name: p.name, income: p.monthly_income * 12, expenses: 0, noi: 0,
  }));

  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "1rem", marginBottom: "1.5rem" }}>
        <div className="card" style={{ textAlign: "center", borderTop: "3px solid #2563eb" }}>
          <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Properties</p>
          <p style={{ fontSize: "1.5rem", fontWeight: 700 }}>{portfolio.property_count}</p>
        </div>
        <div className="card" style={{ textAlign: "center", borderTop: "3px solid #7c3aed" }}>
          <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Total Units</p>
          <p style={{ fontSize: "1.5rem", fontWeight: 700 }}>{portfolio.total_units}</p>
        </div>
        <div className="card" style={{ textAlign: "center", borderTop: "3px solid #16a34a" }}>
          <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Monthly Income</p>
          <p style={{ fontSize: "1.5rem", fontWeight: 700, color: "#16a34a" }}>{formatCurrency(financials.monthly_income)}</p>
        </div>
        <div className="card" style={{ textAlign: "center", borderTop: "3px solid #dc2626" }}>
          <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Annual Expenses</p>
          <p style={{ fontSize: "1.5rem", fontWeight: 700, color: "#dc2626" }}>{formatCurrency(financials.annual_expenses)}</p>
        </div>
        <div className="card" style={{ textAlign: "center", borderTop: "3px solid #0891b2" }}>
          <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Occupancy</p>
          <p style={{ fontSize: "1.5rem", fontWeight: 700 }}>{portfolio.occupancy_rate.toFixed(0)}%</p>
        </div>
        <div className="card" style={{ textAlign: "center", borderTop: `3px solid ${financials.noi >= 0 ? "#16a34a" : "#dc2626"}` }}>
          <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Annual NOI</p>
          <p style={{ fontSize: "1.5rem", fontWeight: 700, color: financials.noi >= 0 ? "#16a34a" : "#dc2626" }}>{formatCurrency(financials.noi)}</p>
        </div>
        {financials.cap_rate > 0 && (
          <div className="card" style={{ textAlign: "center", borderTop: "3px solid #f59e0b" }}>
            <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Cap Rate</p>
            <p style={{ fontSize: "1.5rem", fontWeight: 700 }}>{financials.cap_rate.toFixed(2)}%</p>
          </div>
        )}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1.5rem" }}>
        {expenseBreakdown.length > 0 && (
          <div className="card">
            <h3 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "1rem" }}>Expense Breakdown</h3>
            <div style={{ height: 300 }}>
              <ResponsiveContainer>
                <RechartsPie>
                  <Pie
                    data={expenseBreakdown}
                    dataKey="total"
                    nameKey="category"
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    label={({ category, percent }: { category: string; percent: number }) => `${category} ${(percent * 100).toFixed(0)}%`}
                  >
                    {expenseBreakdown.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => formatCurrency(v)} />
                </RechartsPie>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {propertyPerformance.length > 0 && (
          <div className="card">
            <h3 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "1rem" }}>Property Performance</h3>
            <div style={{ height: 300 }}>
              <ResponsiveContainer>
                <BarChart data={propertyPerformance} layout="vertical" margin={{ left: 80 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(v: number) => formatCurrency(v)} />
                  <Bar dataKey="income" fill="#22c55e" name="Annual Income" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ProfitLossReport({ data }: { data: Record<string, unknown> }) {
  const d = data as {
    total_income: number; total_expenses: number; net_income: number;
    monthly: Array<{ month: string; income: number; expenses: number; net: number }>;
  };

  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "1rem", marginBottom: "1.5rem" }}>
        <div className="card" style={{ textAlign: "center", borderTop: "3px solid #16a34a" }}>
          <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Total Income</p>
          <p style={{ fontSize: "1.5rem", fontWeight: 700, color: "#16a34a" }}>{formatCurrency(d.total_income || 0)}</p>
        </div>
        <div className="card" style={{ textAlign: "center", borderTop: "3px solid #dc2626" }}>
          <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Total Expenses</p>
          <p style={{ fontSize: "1.5rem", fontWeight: 700, color: "#dc2626" }}>{formatCurrency(d.total_expenses || 0)}</p>
        </div>
        <div className="card" style={{ textAlign: "center", borderTop: `3px solid ${(d.net_income || 0) >= 0 ? "#16a34a" : "#dc2626"}` }}>
          <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Net Income</p>
          <p style={{ fontSize: "1.5rem", fontWeight: 700, color: (d.net_income || 0) >= 0 ? "#16a34a" : "#dc2626" }}>{formatCurrency(d.net_income || 0)}</p>
        </div>
      </div>

      {Array.isArray(d.monthly) && d.monthly.length > 0 && (
        <div className="card">
          <h3 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "1rem" }}>Monthly P&L</h3>
          <div style={{ height: 350 }}>
            <ResponsiveContainer>
              <ComposedChart data={d.monthly} margin={{ top: 5, right: 20, bottom: 5, left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v: number) => formatCurrency(v)} />
                <Legend />
                <Bar dataKey="income" fill="#22c55e" name="Income" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expenses" fill="#ef4444" name="Expenses" radius={[4, 4, 0, 0]} />
                <Line type="monotone" dataKey="net" stroke="#2563eb" strokeWidth={2} name="Net Income" />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}

function RentRollReport({ data }: { data: Record<string, unknown> }) {
  const raw = data as {
    summary?: { total_leases: number; total_monthly_rent: number; total_annual_rent: number; average_rent: number };
    leases?: Array<{
      id: string; property_name: string; tenant_name: string; unit_number: string | null;
      monthly_rent: number; lease_start: string; lease_end: string; status: string;
    }>;
  };

  const summary = raw.summary || { total_leases: 0, total_monthly_rent: 0, total_annual_rent: 0, average_rent: 0 };
  const leases = raw.leases || [];

  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: "1rem", marginBottom: "1.5rem" }}>
        <div className="card" style={{ textAlign: "center" }}>
          <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Active Leases</p>
          <p style={{ fontSize: "1.5rem", fontWeight: 700 }}>{summary.total_leases}</p>
        </div>
        <div className="card" style={{ textAlign: "center" }}>
          <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Monthly Rent</p>
          <p style={{ fontSize: "1.5rem", fontWeight: 700, color: "#16a34a" }}>{formatCurrency(summary.total_monthly_rent)}</p>
        </div>
        <div className="card" style={{ textAlign: "center" }}>
          <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Annual Rent</p>
          <p style={{ fontSize: "1.5rem", fontWeight: 700, color: "#16a34a" }}>{formatCurrency(summary.total_annual_rent)}</p>
        </div>
        <div className="card" style={{ textAlign: "center" }}>
          <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Avg Rent</p>
          <p style={{ fontSize: "1.5rem", fontWeight: 700 }}>{formatCurrency(summary.average_rent)}</p>
        </div>
      </div>

      {leases.length > 0 && (
        <div className="card" style={{ padding: 0, overflow: "hidden" }}>
          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th>Property</th>
                  <th>Tenant</th>
                  <th>Unit</th>
                  <th>Monthly Rent</th>
                  <th>Start</th>
                  <th>End</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {leases.map((l) => (
                  <tr key={l.id}>
                    <td style={{ fontWeight: 500 }}>{l.property_name}</td>
                    <td>{l.tenant_name}</td>
                    <td>{l.unit_number || "-"}</td>
                    <td>{formatCurrency(l.monthly_rent)}</td>
                    <td>{formatDate(l.lease_start)}</td>
                    <td>{formatDate(l.lease_end)}</td>
                    <td><span className={`badge ${l.status === "active" ? "badge-success" : "badge-neutral"}`}>{l.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function ExpenseSummaryReport({ data }: { data: Record<string, unknown> }) {
  const raw = data as {
    summary?: { total_expenses: number; category_count: number; average_per_category: number };
    by_category?: Array<{ category: string; total_amount: number; expense_count: number; average_amount: number }>;
    year_over_year?: Array<{ year: string; total_amount: number; expense_count: number }>;
  };

  const summary = raw.summary || { total_expenses: 0, category_count: 0, average_per_category: 0 };
  const byCategory = (raw.by_category || []).map(c => ({ category: c.category, total: c.total_amount, count: c.expense_count, average: c.average_amount }));

  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "1rem", marginBottom: "1.5rem" }}>
        <div className="card" style={{ textAlign: "center", borderTop: "3px solid #dc2626" }}>
          <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Total Expenses</p>
          <p style={{ fontSize: "1.5rem", fontWeight: 700, color: "#dc2626" }}>{formatCurrency(summary.total_expenses)}</p>
        </div>
        <div className="card" style={{ textAlign: "center", borderTop: "3px solid #2563eb" }}>
          <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Categories</p>
          <p style={{ fontSize: "1.5rem", fontWeight: 700 }}>{summary.category_count}</p>
        </div>
        <div className="card" style={{ textAlign: "center", borderTop: "3px solid #f59e0b" }}>
          <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Avg per Category</p>
          <p style={{ fontSize: "1.5rem", fontWeight: 700, color: "#f59e0b" }}>{formatCurrency(summary.average_per_category)}</p>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1.5rem" }}>
        {byCategory.length > 0 && (
          <div className="card">
            <h3 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "1rem" }}>By Category</h3>
            <div style={{ height: 300 }}>
              <ResponsiveContainer>
                <RechartsPie>
                  <Pie
                    data={byCategory}
                    dataKey="total"
                    nameKey="category"
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    label={({ category, percent }: { category: string; percent: number }) => `${category} ${(percent * 100).toFixed(0)}%`}
                  >
                    {byCategory.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => formatCurrency(v)} />
                </RechartsPie>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {byCategory.length > 0 && (
          <div className="card">
            <h3 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "1rem" }}>Category Details</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              {byCategory.map((c, i) => (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.5rem", borderRadius: "0.375rem", background: "#f8fafc" }}>
                  <span style={{ fontWeight: 500, fontSize: "0.875rem", textTransform: "capitalize" }}>{c.category}</span>
                  <div style={{ textAlign: "right" }}>
                    <span style={{ fontWeight: 600, fontSize: "0.875rem" }}>{formatCurrency(c.total)}</span>
                    <span style={{ fontSize: "0.75rem", color: "#64748b", marginLeft: "0.5rem" }}>({c.count} expenses, avg {formatCurrency(c.average)})</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function InvestorSummaryReport({ data }: { data: Record<string, unknown> }) {
  const raw = data as {
    summary?: { total_investors: number; total_investment: number; total_estimated_returns: number };
    investors?: Array<{
      investor_name: string; email: string; company: string;
      total_investment: number; estimated_annual_return: number;
      properties: Array<{
        property_name: string; ownership_percentage: number; investment_amount: number; role: string;
        property_noi: number; estimated_annual_return: number;
      }>;
    }>;
  };

  const summary = raw.summary || { total_investors: 0, total_investment: 0, total_estimated_returns: 0 };
  const investors = raw.investors || [];

  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "1rem", marginBottom: "1.5rem" }}>
        <div className="card" style={{ textAlign: "center", borderTop: "3px solid #7c3aed" }}>
          <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Total Investors</p>
          <p style={{ fontSize: "1.5rem", fontWeight: 700 }}>{summary.total_investors}</p>
        </div>
        <div className="card" style={{ textAlign: "center", borderTop: "3px solid #16a34a" }}>
          <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Total Investment</p>
          <p style={{ fontSize: "1.5rem", fontWeight: 700, color: "#16a34a" }}>{formatCurrency(summary.total_investment)}</p>
        </div>
        <div className="card" style={{ textAlign: "center", borderTop: `3px solid ${summary.total_estimated_returns >= 0 ? "#16a34a" : "#dc2626"}` }}>
          <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Est. Annual Returns</p>
          <p style={{ fontSize: "1.5rem", fontWeight: 700, color: summary.total_estimated_returns >= 0 ? "#16a34a" : "#dc2626" }}>{formatCurrency(summary.total_estimated_returns)}</p>
        </div>
      </div>

      {investors.length > 0 && (
        <div className="card" style={{ padding: 0, overflow: "hidden" }}>
          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th>Investor</th>
                  <th>Company</th>
                  <th>Properties</th>
                  <th>Total Investment</th>
                  <th>Est. Annual Return</th>
                </tr>
              </thead>
              <tbody>
                {investors.map((inv, i) => (
                  <tr key={i}>
                    <td style={{ fontWeight: 500 }}>{inv.investor_name}</td>
                    <td>{inv.company || "-"}</td>
                    <td>{inv.properties.length}</td>
                    <td>{formatCurrency(inv.total_investment || 0)}</td>
                    <td style={{ color: (inv.estimated_annual_return || 0) >= 0 ? "#16a34a" : "#dc2626" }}>
                      {formatCurrency(inv.estimated_annual_return || 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
