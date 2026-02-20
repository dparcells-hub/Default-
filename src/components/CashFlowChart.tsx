"use client";

import { useEffect, useState } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, Line, ComposedChart,
} from "recharts";
import { TrendingUp, TrendingDown, DollarSign, Percent, Building2, PieChart } from "lucide-react";

interface CashFlowEntry {
  month: string;
  total_income: number;
  total_expenses: number;
  net_cash_flow: number;
}

interface Metrics {
  total_income: number;
  total_expenses: number;
  noi: number;
  cap_rate: number | null;
  cash_on_cash: number | null;
  monthly_cash_flow: number;
  occupancy_rate: number;
  expense_ratio: number;
}

interface Props {
  propertyId: string;
  purchasePrice: number | null;
}

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n);
}

export default function CashFlowChart({ propertyId, purchasePrice }: Props) {
  const [cashflow, setCashflow] = useState<CashFlowEntry[]>([]);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [months, setMonths] = useState(12);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/cashflow?property_id=${propertyId}&months=${months}`)
      .then((r) => r.json())
      .then((data) => {
        setCashflow(data.cashflow);
        setMetrics(data.metrics);
      })
      .finally(() => setLoading(false));
  }, [propertyId, months]);

  if (loading) {
    return <p style={{ color: "#64748b" }}>Loading cash flow data...</p>;
  }

  if (!metrics) return null;

  const metricCards = [
    {
      label: "Net Operating Income",
      value: formatCurrency(metrics.noi),
      icon: <DollarSign size={18} />,
      color: metrics.noi >= 0 ? "#16a34a" : "#dc2626",
      subtitle: `${months}-month period`,
    },
    {
      label: "Monthly Cash Flow",
      value: formatCurrency(metrics.monthly_cash_flow),
      icon: metrics.monthly_cash_flow >= 0 ? <TrendingUp size={18} /> : <TrendingDown size={18} />,
      color: metrics.monthly_cash_flow >= 0 ? "#16a34a" : "#dc2626",
      subtitle: "Average per month",
    },
    {
      label: "Cap Rate",
      value: metrics.cap_rate !== null ? `${metrics.cap_rate.toFixed(2)}%` : "N/A",
      icon: <Percent size={18} />,
      color: "#2563eb",
      subtitle: purchasePrice ? `On ${formatCurrency(purchasePrice)}` : "Set purchase price",
    },
    {
      label: "Cash-on-Cash Return",
      value: metrics.cash_on_cash !== null ? `${metrics.cash_on_cash.toFixed(2)}%` : "N/A",
      icon: <TrendingUp size={18} />,
      color: "#7c3aed",
      subtitle: "Annualized",
    },
    {
      label: "Occupancy Rate",
      value: `${metrics.occupancy_rate.toFixed(0)}%`,
      icon: <Building2 size={18} />,
      color: "#0891b2",
      subtitle: "Current",
    },
    {
      label: "Expense Ratio",
      value: `${metrics.expense_ratio.toFixed(1)}%`,
      icon: <PieChart size={18} />,
      color: metrics.expense_ratio > 60 ? "#dc2626" : "#f59e0b",
      subtitle: "Expenses / Income",
    },
  ];

  return (
    <div>
      {/* Period Selector */}
      <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1.5rem" }}>
        {[6, 12, 24].map((m) => (
          <button
            key={m}
            className={`btn btn-sm ${months === m ? "btn-primary" : "btn-secondary"}`}
            onClick={() => setMonths(m)}
          >
            {m} months
          </button>
        ))}
      </div>

      {/* Investment Metrics */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "1rem", marginBottom: "1.5rem" }}>
        {metricCards.map((card) => (
          <div key={card.label} className="card" style={{ display: "flex", alignItems: "flex-start", gap: "0.75rem" }}>
            <div style={{ width: "36px", height: "36px", borderRadius: "0.5rem", background: `${card.color}15`, color: card.color, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              {card.icon}
            </div>
            <div>
              <p style={{ fontSize: "0.7rem", color: "#64748b", fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.05em" }}>{card.label}</p>
              <p style={{ fontSize: "1.125rem", fontWeight: 700, color: card.color }}>{card.value}</p>
              <p style={{ fontSize: "0.7rem", color: "#94a3b8" }}>{card.subtitle}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Income vs Expenses Summary */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "1rem", marginBottom: "1.5rem" }}>
        <div className="card" style={{ textAlign: "center", borderTop: "3px solid #16a34a" }}>
          <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Total Income</p>
          <p style={{ fontSize: "1.25rem", fontWeight: 700, color: "#16a34a" }}>{formatCurrency(metrics.total_income)}</p>
        </div>
        <div className="card" style={{ textAlign: "center", borderTop: "3px solid #dc2626" }}>
          <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Total Expenses</p>
          <p style={{ fontSize: "1.25rem", fontWeight: 700, color: "#dc2626" }}>{formatCurrency(metrics.total_expenses)}</p>
        </div>
        <div className="card" style={{ textAlign: "center", borderTop: `3px solid ${metrics.noi >= 0 ? "#16a34a" : "#dc2626"}` }}>
          <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Net Operating Income</p>
          <p style={{ fontSize: "1.25rem", fontWeight: 700, color: metrics.noi >= 0 ? "#16a34a" : "#dc2626" }}>{formatCurrency(metrics.noi)}</p>
        </div>
      </div>

      {/* Cash Flow Chart */}
      <div className="card">
        <h3 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "1rem" }}>Monthly Cash Flow</h3>
        {cashflow.length === 0 ? (
          <p style={{ color: "#64748b", fontSize: "0.875rem" }}>No cash flow data available yet. Add leases and expenses to see your monthly breakdown.</p>
        ) : (
          <div style={{ width: "100%", height: 350 }}>
            <ResponsiveContainer>
              <ComposedChart data={cashflow} margin={{ top: 5, right: 20, bottom: 5, left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 12, fill: "#64748b" }}
                  tickFormatter={(v: string) => {
                    const [y, m] = v.split("-");
                    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
                    return `${months[parseInt(m) - 1]} ${y.slice(2)}`;
                  }}
                />
                <YAxis tick={{ fontSize: 12, fill: "#64748b" }} tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`} />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    formatCurrency(typeof value === "number" ? value : 0),
                    (name === "total_income" ? "Income" : name === "total_expenses" ? "Expenses" : "Net Cash Flow"),
                  ]}
                  labelFormatter={(label) => {
                    const str = String(label);
                    const [y, m] = str.split("-");
                    const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
                    return `${months[parseInt(m) - 1]} ${y}`;
                  }}
                />
                <Legend
                  formatter={(value: string) =>
                    value === "total_income" ? "Income" : value === "total_expenses" ? "Expenses" : "Net Cash Flow"
                  }
                />
                <Bar dataKey="total_income" fill="#22c55e" radius={[4, 4, 0, 0]} />
                <Bar dataKey="total_expenses" fill="#ef4444" radius={[4, 4, 0, 0]} />
                <Line type="monotone" dataKey="net_cash_flow" stroke="#2563eb" strokeWidth={2} dot={{ r: 3 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
